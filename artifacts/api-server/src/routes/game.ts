import { Router, type IRouter } from "express";
import { db, calledNumbersTable, bingoCardsTable } from "@workspace/db";
import {
  GetCalledNumbersResponse,
  GetAllCardsResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/game/called-numbers", async (_req, res): Promise<void> => {
  const rows = await db.select().from(calledNumbersTable).orderBy(calledNumbersTable.called_at);
  const calledNums = rows.map((r) => r.number);
  const lastCalled = calledNums.length > 0 ? calledNums[calledNums.length - 1] : null;

  res.json(GetCalledNumbersResponse.parse({
    called_numbers: calledNums,
    last_called: lastCalled,
  }));
});

router.get("/game/cards", async (_req, res): Promise<void> => {
  const cards = await db.select({ id: bingoCardsTable.id }).from(bingoCardsTable);
  const ids = cards.map((c) => c.id);

  res.json(GetAllCardsResponse.parse({
    cards: ids,
    total: ids.length,
  }));
});

export default router;
