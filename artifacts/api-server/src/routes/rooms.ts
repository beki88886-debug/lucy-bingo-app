import { Router, type IRouter } from "express";
import { db, bingoCardsTable, gameRoomsTable } from "@workspace/db";
import { GetRoomsResponse, GetRoomCardsResponse, LeaveRoomResponse } from "@workspace/api-zod";
import { getLiveRoomData } from "../lib/gameEngine";

const router: IRouter = Router();

router.get("/rooms", async (req, res): Promise<void> => {
  const userId = req.headers["x-user-id"] as string;
  if (!userId) { res.status(401).json({ status: "error", message: "Unauthorized" }); return; }

  const rooms = await db.select().from(gameRoomsTable);

  const roomsData = rooms.map(r => {
    const live = getLiveRoomData(r.id);
    const maxConcurrent = r.bet_amount === 10 ? 2 : 10;
    let status: "waiting" | "starting" | "in_progress" = r.status as any;
    if (live.timerSeconds !== null && live.timerSeconds > 0) status = "starting";
    return {
      id: r.id,
      bet_amount: r.bet_amount,
      player_count: live.playerCount,
      max_concurrent: maxConcurrent,
      status,
      timer_seconds: live.timerSeconds,
      pot: live.playerCount * r.bet_amount,
    };
  });

  res.json(GetRoomsResponse.parse({ rooms: roomsData }));
});

router.get("/rooms/:roomId/cards", async (req, res): Promise<void> => {
  const userId = req.headers["x-user-id"] as string;
  if (!userId) { res.status(401).json({ status: "error", message: "Unauthorized" }); return; }

  const { roomId } = req.params;
  const cards = await db.select().from(bingoCardsTable).limit(400);
  const live = getLiveRoomData(roomId);

  const cardInfos = cards.map(c => ({
    card_id: c.id,
    is_taken: false,
    owner_id: null,
  }));

  res.json(GetRoomCardsResponse.parse({
    room_id: roomId,
    cards: cardInfos,
    my_selected_cards: [],
    timer_seconds: live.timerSeconds,
  }));
});

router.post("/rooms/:roomId/leave", async (_req, res): Promise<void> => {
  res.json(LeaveRoomResponse.parse({ status: "success", message: "ክፍሉን ለቀዋል" }));
});

export default router;
