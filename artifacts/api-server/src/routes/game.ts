import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, gameRoundsTable, roundPlayersTable, bingoCardsTable, usersTable } from "@workspace/db";
import { GetGameStateResponse, ClaimBingoBody, ClaimBingoResponse } from "@workspace/api-zod";

const router: IRouter = Router();

type BingoCardData = {
  id: number;
  B: (number | string)[];
  I: (number | string)[];
  N: (number | string)[];
  G: (number | string)[];
  O: (number | string)[];
};

function checkBingo(card: BingoCardData, calledSet: Set<number>): boolean {
  const isMarked = (v: number | string) => v === "FREE" || calledSet.has(v as number);
  const cols = ["B", "I", "N", "G", "O"] as const;
  const grid = cols.map(c => card[c]);
  for (let row = 0; row < 5; row++) if (cols.every((_, ci) => isMarked(grid[ci][row]))) return true;
  for (let ci = 0; ci < 5; ci++) if (grid[ci].every(v => isMarked(v))) return true;
  if ([0,1,2,3,4].every(i => isMarked(grid[i][i]))) return true;
  if ([0,1,2,3,4].every(i => isMarked(grid[i][4-i]))) return true;
  return false;
}

router.get("/game/:roundId/state", async (req, res): Promise<void> => {
  const userId = req.headers["x-user-id"] as string;
  if (!userId) { res.status(401).json({ status: "error", message: "Unauthorized" }); return; }

  const rawRoundId = Array.isArray(req.params.roundId) ? req.params.roundId[0] : req.params.roundId;
  const [round] = await db.select().from(gameRoundsTable).where(eq(gameRoundsTable.round_id, rawRoundId));
  if (!round) { res.status(404).json({ status: "error", message: "Round not found" }); return; }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.telegram_id, userId));
  let myCards: BingoCardData[] = [];
  if (user) {
    const [rp] = await db.select().from(roundPlayersTable)
      .where(eq(roundPlayersTable.round_id, rawRoundId));
    if (rp) {
      const cardIds = rp.card_ids as number[];
      const cardRows = await Promise.all(cardIds.map(cid =>
        db.select().from(bingoCardsTable).where(eq(bingoCardsTable.id, cid))
      ));
      myCards = cardRows.flat().map(r => r.card_data as unknown as BingoCardData);
    }
  }

  const calledNums = round.called_numbers as number[];
  res.json(GetGameStateResponse.parse({
    round_id: round.round_id,
    room_id: round.room_id,
    status: round.status as "waiting" | "active" | "finished",
    called_numbers: calledNums,
    last_called: calledNums.length > 0 ? calledNums[calledNums.length - 1] : null,
    my_cards: myCards,
    player_count: round.player_count,
    pot: round.pot,
    bet_amount: round.bet_amount,
    winner_id: round.winner_id ? String(round.winner_id) : null,
    winner_username: round.winner_username ?? null,
    house_cut: round.house_cut,
  }));
});

router.post("/game/:roundId/claim-bingo", async (req, res): Promise<void> => {
  const userId = req.headers["x-user-id"] as string;
  if (!userId) { res.status(401).json({ status: "error", message: "Unauthorized" }); return; }

  const rawRoundId = Array.isArray(req.params.roundId) ? req.params.roundId[0] : req.params.roundId;
  const parsed = ClaimBingoBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ valid: false, message: parsed.error.message }); return; }

  const { card_id } = parsed.data;
  const [round] = await db.select().from(gameRoundsTable).where(eq(gameRoundsTable.round_id, rawRoundId));
  if (!round || round.status !== "active") {
    res.json(ClaimBingoResponse.parse({ valid: false, message: "ጨዋታው አልቋል ወይም አልጀመረም" }));
    return;
  }

  const calledSet = new Set<number>(round.called_numbers as number[]);
  const [cardRow] = await db.select().from(bingoCardsTable).where(eq(bingoCardsTable.id, card_id));
  if (!cardRow) { res.json(ClaimBingoResponse.parse({ valid: false, message: "ካርዱ አልተገኘም" })); return; }

  const card = cardRow.card_data as unknown as BingoCardData;
  if (checkBingo(card, calledSet)) {
    res.json(ClaimBingoResponse.parse({ valid: true, message: "🎉 BINGO! አሸነፉ!", prize: round.pot * 0.85 }));
  } else {
    res.json(ClaimBingoResponse.parse({ valid: false, message: "ቢንጎ አላሸነፉም — ጉዞ ያጣሉ" }));
  }
});

export default router;
