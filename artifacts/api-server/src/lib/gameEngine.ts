import { db, bingoCardsTable, gameRoundsTable, gameRoomsTable, roundPlayersTable, usersTable, houseCutTable, transactionsTable } from "@workspace/db";
import { eq, and, sql } from "drizzle-orm";
import { WebSocketServer, WebSocket } from "ws";
import crypto from "crypto";

export interface BingoCardData {
  id: number;
  B: (number | string)[];
  I: (number | string)[];
  N: (number | string)[];
  G: (number | string)[];
  O: (number | string)[];
}

// ── In-memory state ──────────────────────────────────────────────────────────
const roomConnections = new Map<string, Set<WebSocket>>(); // roomKey → sockets
const roundConnections = new Map<string, Set<WebSocket>>(); // roundId → sockets
const socketMeta = new Map<WebSocket, { userId: string; roomId?: string; roundId?: string }>();
const roomTimers = new Map<string, NodeJS.Timeout>();
const ballTimers = new Map<string, NodeJS.Timeout>();
// cardOwners: roomKey → cardId → userId (anti-duplicate)
const cardOwners = new Map<string, Map<number, string>>();
// playerCards: roomKey → userId → cardIds[]
const playerCards = new Map<string, Map<string, number[]>>();
// roomTimerSeconds: remaining seconds per room
const roomTimerSeconds = new Map<string, number>();

function getRoomKey(roomId: string) { return roomId; }

function getBingo75Letter(n: number): string {
  if (n <= 15) return "B";
  if (n <= 30) return "I";
  if (n <= 45) return "N";
  if (n <= 60) return "G";
  return "O";
}

function broadcast(sockets: Set<WebSocket> | undefined, msg: object) {
  if (!sockets) return;
  const data = JSON.stringify(msg);
  for (const ws of sockets) {
    if (ws.readyState === WebSocket.OPEN) ws.send(data);
  }
}

function checkBingo(card: BingoCardData, calledSet: Set<number>): boolean {
  const isMarked = (v: number | string) => v === "FREE" || calledSet.has(v as number);
  const cols = ["B", "I", "N", "G", "O"] as const;
  const grid = cols.map(c => card[c]);

  for (let row = 0; row < 5; row++) {
    if (cols.every((_, ci) => isMarked(grid[ci][row]))) return true;
  }
  for (let ci = 0; ci < 5; ci++) {
    if (grid[ci].every(v => isMarked(v))) return true;
  }
  if ([0,1,2,3,4].every(i => isMarked(grid[i][i]))) return true;
  if ([0,1,2,3,4].every(i => isMarked(grid[i][4-i]))) return true;
  return false;
}

async function startBallCalling(roundId: string) {
  const calledNumbers: number[] = [];
  const available = Array.from({ length: 75 }, (_, i) => i + 1);

  async function callNextBall() {
    if (available.length === 0) return;

    const idx = Math.floor(Math.random() * available.length);
    const num = available.splice(idx, 1)[0];
    calledNumbers.push(num);
    const letter = getBingo75Letter(num);

    // Update DB
    await db.update(gameRoundsTable)
      .set({ called_numbers: calledNumbers as any, balls_called: calledNumbers.length })
      .where(eq(gameRoundsTable.round_id, roundId));

    // Broadcast to round participants
    const sockets = roundConnections.get(roundId);
    broadcast(sockets, { type: "ball_called", number: num, letter, history: calledNumbers });

    // Auto-check for winner after each ball
    await checkAllPlayersForWin(roundId, new Set(calledNumbers));

    // Re-check if game is still active
    const [round] = await db.select().from(gameRoundsTable).where(eq(gameRoundsTable.round_id, roundId));
    if (!round || round.status !== "active") return;

    const timer = setTimeout(callNextBall, 4000);
    ballTimers.set(roundId, timer);
  }

  // Start after 2s delay
  setTimeout(callNextBall, 2000);
}

async function checkAllPlayersForWin(roundId: string, calledSet: Set<number>): Promise<boolean> {
  const players = await db.select().from(roundPlayersTable).where(eq(roundPlayersTable.round_id, roundId));
  const [round] = await db.select().from(gameRoundsTable).where(eq(gameRoundsTable.round_id, roundId));
  if (!round || round.status !== "active") return false;

  for (const player of players) {
    const cardIds = player.card_ids as number[];
    for (const cardId of cardIds) {
      const [cardRow] = await db.select().from(bingoCardsTable).where(eq(bingoCardsTable.id, cardId));
      if (!cardRow) continue;
      const card = cardRow.card_data as unknown as BingoCardData;
      if (checkBingo(card, calledSet)) {
        await endGameWithWinner(roundId, player.user_id, round);
        return true;
      }
    }
  }
  return false;
}

async function endGameWithWinner(roundId: string, winnerId: number, round: any) {
  const timer = ballTimers.get(roundId);
  if (timer) { clearTimeout(timer); ballTimers.delete(roundId); }

  const [winner] = await db.select().from(usersTable).where(eq(usersTable.id, winnerId));
  if (!winner) return;

  const HOUSE_CUT_PERCENT = 0.15;
  const houseCutAmount = round.pot * HOUSE_CUT_PERCENT;
  const prize = round.pot - houseCutAmount;

  // Update winner balance
  if (winner.lifetime_deposit >= 50 || winner.is_premium) {
    await db.update(usersTable).set({ real_balance: winner.real_balance + prize }).where(eq(usersTable.id, winnerId));
  } else {
    await db.update(usersTable).set({ bonus_balance: winner.bonus_balance + prize }).where(eq(usersTable.id, winnerId));
  }

  // Record house cut
  await db.insert(houseCutTable).values({ round_id: roundId, amount: houseCutAmount });

  // Record prize transaction
  await db.insert(transactionsTable).values({
    user_id: winnerId,
    type: "prize",
    amount: prize,
    status: "completed",
    description: `BINGO prize from round ${roundId}`,
  });

  // Update round
  await db.update(gameRoundsTable).set({
    status: "finished",
    winner_id: winnerId,
    winner_username: winner.username,
    prize,
    house_cut: houseCutAmount,
    finished_at: new Date(),
  }).where(eq(gameRoundsTable.round_id, roundId));

  // Update room status
  await db.update(gameRoomsTable).set({ status: "waiting", current_round_id: null }).where(eq(gameRoomsTable.id, round.room_id));

  // Broadcast winner
  const sockets = roundConnections.get(roundId);
  broadcast(sockets, {
    type: "game_over",
    winnerId: String(winnerId),
    winnerUsername: winner.username,
    prize,
    message: `🎉 ${winner.username} አሸነፈ! ${prize.toFixed(2)} ብር አግኝቷል!`,
  });

  // After 5s redirect players back to room
  setTimeout(() => {
    const rSockets = roundConnections.get(roundId);
    broadcast(rSockets, { type: "redirect_lobby", roomId: round.room_id });
    roundConnections.delete(roundId);
  }, 5000);
}

export async function startGame(roomId: string) {
  const key = getRoomKey(roomId);
  const timer = roomTimers.get(key);
  if (timer) { clearTimeout(timer); roomTimers.delete(key); }

  // Get room
  const [room] = await db.select().from(gameRoomsTable).where(eq(gameRoomsTable.id, roomId));
  if (!room) return;

  const players = playerCards.get(key);
  if (!players || players.size < 2) {
    // Not enough players — reset
    resetRoom(roomId);
    const sockets = roomConnections.get(key);
    broadcast(sockets, { type: "room_reset", message: "ቢያንስ 2 ተጫዋቾች ያስፈልጋሉ" });
    return;
  }

  const roundId = `round-${crypto.randomUUID().slice(0, 8)}`;
  const betAmount = room.bet_amount;
  const playerCount = players.size;
  const pot = betAmount * playerCount;

  // Create round
  await db.insert(gameRoundsTable).values({
    round_id: roundId,
    room_id: roomId,
    bet_amount: betAmount,
    player_count: playerCount,
    pot,
    called_numbers: [] as any,
    status: "active",
    started_at: new Date(),
  });

  // Update room
  await db.update(gameRoomsTable).set({ status: "in_progress", current_round_id: roundId }).where(eq(gameRoomsTable.id, roomId));

  // Create round_players and deduct bets
  for (const [userId, cardIds] of players) {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.telegram_id, userId));
    if (!user) continue;

    const totalCost = betAmount * cardIds.length;
    if (user.lifetime_deposit >= 50 || user.is_premium) {
      await db.update(usersTable).set({ real_balance: user.real_balance - totalCost }).where(eq(usersTable.id, user.id));
    } else {
      await db.update(usersTable).set({ bonus_balance: user.bonus_balance - totalCost }).where(eq(usersTable.id, user.id));
    }

    await db.insert(transactionsTable).values({
      user_id: user.id,
      type: "bet",
      amount: -totalCost,
      status: "completed",
      description: `Bet on round ${roundId}`,
    });

    await db.insert(roundPlayersTable).values({
      round_id: roundId,
      user_id: user.id,
      card_ids: cardIds as any,
      marked_numbers: [] as any,
    });
  }

  // Migrate room connections to round connections
  const roomSockets = roomConnections.get(key) ?? new Set<WebSocket>();
  roundConnections.set(roundId, new Set(roomSockets));
  for (const ws of roomSockets) {
    const meta = socketMeta.get(ws);
    if (meta) { meta.roundId = roundId; meta.roomId = undefined; }
  }

  broadcast(roundConnections.get(roundId), { type: "game_start", roundId, pot, betAmount, playerCount });

  // Start ball calling
  await startBallCalling(roundId);
}

export function getLiveRoomData(roomId: string): { playerCount: number; timerSeconds: number | null } {
  const key = getRoomKey(roomId);
  const players = playerCards.get(key);
  const timer = roomTimerSeconds.get(key);
  return {
    playerCount: players ? players.size : 0,
    timerSeconds: timer ?? null,
  };
}

export function resetRoom(roomId: string) {
  const key = getRoomKey(roomId);
  cardOwners.delete(key);
  playerCards.delete(key);
  roomTimerSeconds.delete(key);
}

export function setupWebSocketServer(wss: WebSocketServer) {
  wss.on("connection", (ws: WebSocket, req) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    const userId = url.searchParams.get("userId") ?? "";

    socketMeta.set(ws, { userId });

    ws.on("message", async (data) => {
      let msg: any;
      try { msg = JSON.parse(data.toString()); } catch { return; }

      const meta = socketMeta.get(ws)!;

      if (msg.type === "join_room") {
        const { roomId } = msg;
        if (!roomConnections.has(roomId)) roomConnections.set(roomId, new Set());
        roomConnections.get(roomId)!.add(ws);
        meta.roomId = roomId;

        // Send current state
        const key = getRoomKey(roomId);
        const owners = cardOwners.get(key) ?? new Map();
        const takenCards = Object.fromEntries(owners);
        ws.send(JSON.stringify({ type: "room_state", takenCards, timer: roomTimerSeconds.get(key) ?? null }));
      }

      if (msg.type === "select_card") {
        const { cardId, roomId } = msg;
        const key = getRoomKey(roomId);
        if (!cardOwners.has(key)) cardOwners.set(key, new Map());
        if (!playerCards.has(key)) playerCards.set(key, new Map());

        const owners = cardOwners.get(key)!;
        const players = playerCards.get(key)!;

        // Already taken by someone else
        if (owners.has(cardId) && owners.get(cardId) !== userId) {
          ws.send(JSON.stringify({ type: "card_take_error", cardId, message: "ካርዱ ተወስዷል" }));
          return;
        }

        // Max 2 cards per player
        const myCards = players.get(userId) ?? [];
        if (myCards.length >= 2 && !myCards.includes(cardId)) {
          ws.send(JSON.stringify({ type: "card_take_error", cardId, message: "ከ2 ካርድ በላይ መምረጥ አይቻልም" }));
          return;
        }

        // Toggle: if already mine, release it
        if (owners.get(cardId) === userId) {
          owners.delete(cardId);
          players.set(userId, myCards.filter(c => c !== cardId));
          const sockets = roomConnections.get(roomId);
          broadcast(sockets, { type: "card_released", cardId, userId });
          return;
        }

        owners.set(cardId, userId);
        myCards.push(cardId);
        players.set(userId, myCards);

        const sockets = roomConnections.get(roomId);
        broadcast(sockets, { type: "card_taken", cardId, userId });

        // Start timer if this is the first player
        const allPlayers = players.size;
        if (allPlayers === 1 && !roomTimers.has(key)) {
          let seconds = 40;
          roomTimerSeconds.set(key, seconds);
          broadcast(sockets, { type: "timer_start", seconds });

          const interval = setInterval(async () => {
            seconds--;
            roomTimerSeconds.set(key, seconds);
            broadcast(sockets, { type: "timer_update", seconds });

            if (seconds <= 0) {
              clearInterval(interval);
              roomTimers.delete(key);

              // Auto-assign cards to players without cards
              const room = await db.select().from(gameRoomsTable).where(eq(gameRoomsTable.id, roomId));
              const availableCards = await db.select().from(bingoCardsTable);
              const takenIds = new Set(owners.keys());
              const freeCards = availableCards.filter(c => !takenIds.has(c.id));

              for (const [pid, pcards] of players) {
                if (pcards.length === 0 && freeCards.length > 0) {
                  const fc = freeCards.shift()!;
                  owners.set(fc.id, pid);
                  pcards.push(fc.id);
                  players.set(pid, pcards);
                  broadcast(sockets, { type: "card_taken", cardId: fc.id, userId: pid });
                }
              }

              if (players.size >= 2) {
                await startGame(roomId);
              } else {
                resetRoom(roomId);
                broadcast(sockets, { type: "room_reset", message: "ጊዜ አለቀ — ቢያንስ 2 ተጫዋቾች ያስፈልጋሉ" });
              }
            }
          }, 1000);

          roomTimers.set(key, interval as unknown as NodeJS.Timeout);
        }
      }

      if (msg.type === "join_game") {
        const { roundId } = msg;
        if (!roundConnections.has(roundId)) roundConnections.set(roundId, new Set());
        roundConnections.get(roundId)!.add(ws);
        meta.roundId = roundId;
      }

      if (msg.type === "claim_bingo") {
        const { roundId, cardId } = msg;
        const [round] = await db.select().from(gameRoundsTable).where(eq(gameRoundsTable.round_id, roundId));
        if (!round || round.status !== "active") {
          ws.send(JSON.stringify({ type: "bingo_invalid", message: "ጨዋታው አልቋል" }));
          return;
        }
        const calledSet = new Set<number>(round.called_numbers as number[]);
        const [cardRow] = await db.select().from(bingoCardsTable).where(eq(bingoCardsTable.id, cardId));
        if (!cardRow) return;
        const card = cardRow.card_data as unknown as BingoCardData;
        if (checkBingo(card, calledSet)) {
          const [user] = await db.select().from(usersTable).where(eq(usersTable.telegram_id, userId));
          if (user) await endGameWithWinner(roundId, user.id, round);
        } else {
          ws.send(JSON.stringify({ type: "bingo_invalid", message: "ቢንጎ አላሸነፋችሁም — ጉዞ ያጣሉ" }));
        }
      }
    });

    ws.on("close", () => {
      const meta = socketMeta.get(ws);
      if (meta?.roomId) {
        const sockets = roomConnections.get(meta.roomId);
        sockets?.delete(ws);
      }
      if (meta?.roundId) {
        const sockets = roundConnections.get(meta.roundId);
        sockets?.delete(ws);
      }
      socketMeta.delete(ws);
    });
  });
}
