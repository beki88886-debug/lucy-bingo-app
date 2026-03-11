import { Router, type IRouter } from "express";
import { eq, and } from "drizzle-orm";
import { db, usersTable, userCardsTable, bingoCardsTable, calledNumbersTable, withdrawalRequestsTable } from "@workspace/db";
import {
  JoinUserBody,
  JoinUserResponse,
  GetUserCardQueryParams,
  GetUserCardResponse,
  BuyCardBody,
  BuyCardResponse,
  WithdrawRequestBody,
  WithdrawRequestResponse,
  CheckWinBody,
  CheckWinResponse,
} from "@workspace/api-zod";
import { checkBingo, type BingoCardData } from "../lib/bingo.js";

const router: IRouter = Router();

router.post("/user/join", async (req, res): Promise<void> => {
  const parsed = JoinUserBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ status: "error", message: parsed.error.message });
    return;
  }

  const { user_id, username } = parsed.data;

  const existing = await db.select().from(usersTable).where(eq(usersTable.user_id, user_id));

  if (existing.length > 0) {
    res.json(JoinUserResponse.parse(existing[0]));
    return;
  }

  const [user] = await db
    .insert(usersTable)
    .values({
      user_id,
      username: username ?? "ተጫዋች",
      balance: 0,
      bonus: 20,
      has_deposited: false,
    })
    .returning();

  res.json(JoinUserResponse.parse(user));
});

router.get("/user/card", async (req, res): Promise<void> => {
  const parsed = GetUserCardQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ status: "error", message: parsed.error.message });
    return;
  }

  const { user_id, card_id } = parsed.data;

  if (card_id !== undefined) {
    const [card] = await db.select().from(bingoCardsTable).where(eq(bingoCardsTable.id, card_id));
    if (!card) {
      res.status(404).json({ status: "error", message: "ካርዱ አልተገኘም" });
      return;
    }
    res.json(GetUserCardResponse.parse(card.card_data));
    return;
  }

  // Get user's first card
  const [userCard] = await db.select().from(userCardsTable).where(eq(userCardsTable.user_id, user_id));
  if (!userCard) {
    res.status(404).json({ status: "error", message: "ካርድ አልገዛህም" });
    return;
  }

  const [card] = await db.select().from(bingoCardsTable).where(eq(bingoCardsTable.id, userCard.card_id));
  if (!card) {
    res.status(404).json({ status: "error", message: "ካርዱ አልተገኘም" });
    return;
  }

  res.json(GetUserCardResponse.parse(card.card_data));
});

router.post("/user/buy-card", async (req, res): Promise<void> => {
  const parsed = BuyCardBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ status: "error", message: parsed.error.message });
    return;
  }

  const { user_id, card_id } = parsed.data;

  const [user] = await db.select().from(usersTable).where(eq(usersTable.user_id, user_id));
  if (!user) {
    res.status(404).json({ status: "error", message: "ተጠቃሚው አልተገኘም" });
    return;
  }

  const totalBalance = user.balance + user.bonus;
  const CARD_PRICE = 10;
  if (totalBalance < CARD_PRICE) {
    res.json(BuyCardResponse.parse({ status: "error", message: "በቂ ሂሳብ የለዎትም። ቢያንስ 10 ብር ያስፈልጋል።" }));
    return;
  }

  const [card] = await db.select().from(bingoCardsTable).where(and(eq(bingoCardsTable.id, card_id), eq(bingoCardsTable.is_taken, false)));
  if (!card) {
    res.json(BuyCardResponse.parse({ status: "error", message: "ካርዱ አልተገኘም ወይም ተወስዷል" }));
    return;
  }

  // Deduct from bonus first, then balance
  let newBonus = user.bonus;
  let newBalance = user.balance;
  if (newBonus >= CARD_PRICE) {
    newBonus -= CARD_PRICE;
  } else {
    const remaining = CARD_PRICE - newBonus;
    newBonus = 0;
    newBalance -= remaining;
  }

  await db.update(usersTable).set({ balance: newBalance, bonus: newBonus }).where(eq(usersTable.user_id, user_id));
  await db.update(bingoCardsTable).set({ is_taken: true }).where(eq(bingoCardsTable.id, card_id));
  await db.insert(userCardsTable).values({ user_id, card_id });

  res.json(BuyCardResponse.parse({ status: "success", card: card.card_data, new_balance: newBalance }));
});

router.post("/user/withdraw", async (req, res): Promise<void> => {
  const parsed = WithdrawRequestBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ status: "error", message: parsed.error.message });
    return;
  }

  const { user_id, amount } = parsed.data;

  const [user] = await db.select().from(usersTable).where(eq(usersTable.user_id, user_id));
  if (!user) {
    res.json(WithdrawRequestResponse.parse({ status: "error", message: "ተጠቃሚው አልተገኘም" }));
    return;
  }

  if (!user.has_deposited) {
    res.json(WithdrawRequestResponse.parse({
      status: "denied",
      message: "ብር ለማውጣት የግድ ቢያንስ 100 ብር መጀመሪያ ማስገባት (Deposit) አለብዎት!",
    }));
    return;
  }

  const withdrawAmount = amount ?? user.balance;
  if (withdrawAmount <= 0 || user.balance < withdrawAmount) {
    res.json(WithdrawRequestResponse.parse({ status: "error", message: "በቂ ሂሳብ የለዎትም" }));
    return;
  }

  await db.insert(withdrawalRequestsTable).values({ user_id, amount: withdrawAmount, status: "pending" });

  res.json(WithdrawRequestResponse.parse({ status: "pending", message: "ጥያቄዎ ለአስተዳዳሪ ተልኳል።" }));
});

router.post("/user/check-win", async (req, res): Promise<void> => {
  const parsed = CheckWinBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ status: "error", message: parsed.error.message });
    return;
  }

  const { user_id, card_id } = parsed.data;

  const [card] = await db.select().from(bingoCardsTable).where(eq(bingoCardsTable.id, card_id));
  if (!card) {
    res.json(CheckWinResponse.parse({ won: false, message: "ካርዱ አልተገኘም" }));
    return;
  }

  const calledRows = await db.select().from(calledNumbersTable);
  const calledNums = calledRows.map((r) => r.number);

  const won = checkBingo(card.card_data as unknown as BingoCardData, calledNums);

  if (won) {
    res.json(CheckWinResponse.parse({ won: true, message: "እንኳን ደስ አለዎት! BINGO አሸነፉ! 🎉" }));
  } else {
    res.json(CheckWinResponse.parse({ won: false, message: "ገና አላሸነፉም። ቀጥሉ!" }));
  }
});

export default router;
