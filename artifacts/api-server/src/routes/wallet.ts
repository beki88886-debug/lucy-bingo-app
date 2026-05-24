import { Router, type IRouter } from "express";
import { eq, desc } from "drizzle-orm";
import { db, usersTable, depositsTable, withdrawalsTable, transactionsTable, referralsTable } from "@workspace/db";
import {
  SubmitDepositBody, SubmitDepositResponse,
  SubmitWithdrawalBody, SubmitWithdrawalResponse,
  GetTransactionsResponse, GetReferralInfoResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

async function getUser(telegramId: string) {
  const [user] = await db.select().from(usersTable).where(eq(usersTable.telegram_id, telegramId));
  return user;
}

router.post("/wallet/deposit", async (req, res): Promise<void> => {
  const userId = req.headers["x-user-id"] as string;
  if (!userId) { res.status(401).json({ status: "error", message: "Unauthorized" }); return; }

  const parsed = SubmitDepositBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ status: "error", message: parsed.error.message }); return; }

  const user = await getUser(userId);
  if (!user) { res.status(404).json({ status: "error", message: "User not found" }); return; }

  const { amount, method, sms_text } = parsed.data;
  if (amount < 10) {
    res.json(SubmitDepositResponse.parse({ status: "error", message: "ቢያንስ 10 ብር ማስገባት ያስፈልጋል" }));
    return;
  }

  await db.insert(depositsTable).values({ user_id: user.id, amount, method, sms_text, status: "pending" });
  res.json(SubmitDepositResponse.parse({ status: "success", message: "ጥያቄዎ ለአስተዳዳሪ ተልኳል። ማረጋገጫ ይጠብቁ።" }));
});

router.post("/wallet/withdraw", async (req, res): Promise<void> => {
  const userId = req.headers["x-user-id"] as string;
  if (!userId) { res.status(401).json({ status: "error", message: "Unauthorized" }); return; }

  const parsed = SubmitWithdrawalBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ status: "error", message: parsed.error.message }); return; }

  const user = await getUser(userId);
  if (!user) { res.status(404).json({ status: "error", message: "User not found" }); return; }

  const { amount, phone_number } = parsed.data;

  if (amount < 100) {
    res.json(SubmitWithdrawalResponse.parse({ status: "error", message: "ቢያንስ 100 ብር ማውጣት ያስፈልጋል" }));
    return;
  }

  const accountAge = Date.now() - new Date(user.created_at).getTime();
  if (accountAge < 24 * 60 * 60 * 1000) {
    res.json(SubmitWithdrawalResponse.parse({ status: "error", message: "አካውንቱ ቢያንስ 24 ሰዓት ሊሆን ይገባል" }));
    return;
  }

  const availableBalance = user.lifetime_deposit >= 50 ? user.real_balance : user.bonus_balance;
  if (availableBalance < amount) {
    res.json(SubmitWithdrawalResponse.parse({ status: "error", message: "በቂ ሂሳብ የለዎትም" }));
    return;
  }

  await db.insert(withdrawalsTable).values({ user_id: user.id, amount, phone_number, status: "pending" });
  res.json(SubmitWithdrawalResponse.parse({ status: "success", message: "የማውጣት ጥያቄዎ ለአስተዳዳሪ ተልኳል" }));
});

router.get("/wallet/transactions", async (req, res): Promise<void> => {
  const userId = req.headers["x-user-id"] as string;
  if (!userId) { res.status(401).json({ status: "error", message: "Unauthorized" }); return; }

  const user = await getUser(userId);
  if (!user) { res.status(404).json({ status: "error", message: "User not found" }); return; }

  const txs = await db.select().from(transactionsTable)
    .where(eq(transactionsTable.user_id, user.id))
    .orderBy(desc(transactionsTable.created_at))
    .limit(50);

  res.json(GetTransactionsResponse.parse({
    transactions: txs.map(t => ({
      id: t.id,
      type: t.type,
      amount: t.amount,
      status: t.status,
      description: t.description,
      created_at: t.created_at.toISOString(),
    })),
  }));
});

router.get("/wallet/referral", async (req, res): Promise<void> => {
  const userId = req.headers["x-user-id"] as string;
  if (!userId) { res.status(401).json({ status: "error", message: "Unauthorized" }); return; }

  const user = await getUser(userId);
  if (!user) { res.status(404).json({ status: "error", message: "User not found" }); return; }

  const refs = await db.select().from(referralsTable).where(eq(referralsTable.referrer_id, user.id));
  const totalEarned = refs.reduce((s, r) => s + r.total_earned, 0);
  const today = new Date().toISOString().slice(0, 10);
  const activeReferrals = refs.filter(r => r.last_reward_date === today).length;

  const referralDetails = await Promise.all(refs.map(async r => {
    const [referred] = await db.select().from(usersTable).where(eq(usersTable.id, r.referred_id));
    return {
      username: referred?.username ?? "Unknown",
      joined_at: r.created_at.toISOString(),
      is_active: r.last_reward_date === today,
      earned: r.total_earned,
    };
  }));

  res.json(GetReferralInfoResponse.parse({
    referral_code: user.referral_code,
    referral_link: `https://t.me/LucyBingoBot?start=${user.referral_code}`,
    total_referrals: refs.length,
    active_referrals: activeReferrals,
    total_earned: totalEarned,
    referrals: referralDetails,
  }));
});

export default router;
