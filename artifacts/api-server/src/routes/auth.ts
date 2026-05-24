import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, usersTable, referralsTable, transactionsTable } from "@workspace/db";
import { RegisterUserBody, RegisterUserResponse, GetMeResponse } from "@workspace/api-zod";
import crypto from "crypto";

const router: IRouter = Router();

function generateReferralCode(): string {
  return crypto.randomBytes(4).toString("hex").toUpperCase();
}

function serializeUser(user: any) {
  return {
    ...user,
    created_at: user.created_at instanceof Date ? user.created_at.toISOString() : user.created_at,
    last_active: user.last_active instanceof Date ? user.last_active.toISOString() : user.last_active,
  };
}

router.post("/auth/register", async (req, res): Promise<void> => {
  const parsed = RegisterUserBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ status: "error", message: parsed.error.message });
    return;
  }

  const { telegram_id, username, full_name, referral_code } = parsed.data;

  const existing = await db.select().from(usersTable).where(eq(usersTable.telegram_id, telegram_id));
  if (existing.length > 0) {
    const token = Buffer.from(telegram_id).toString("base64");
    res.json(RegisterUserResponse.parse({ token, user: serializeUser(existing[0]) }));
    return;
  }

  const newCode = generateReferralCode();
  const [user] = await db.insert(usersTable).values({
    telegram_id,
    username,
    full_name: full_name ?? "",
    real_balance: 0,
    bonus_balance: 20,
    lifetime_deposit: 0,
    is_premium: false,
    referral_code: newCode,
    referred_by: referral_code ?? null,
  }).returning();

  await db.insert(transactionsTable).values({
    user_id: user.id,
    type: "bonus",
    amount: 20,
    status: "completed",
    description: "Welcome bonus (20 ብር ጉርሻ)",
  });

  if (referral_code) {
    const [referrer] = await db.select().from(usersTable).where(eq(usersTable.referral_code, referral_code));
    if (referrer) {
      await db.insert(referralsTable).values({
        referrer_id: referrer.id,
        referred_id: user.id,
        daily_earned: 0,
        total_earned: 0,
      });
    }
  }

  const token = Buffer.from(telegram_id).toString("base64");
  res.json(RegisterUserResponse.parse({ token, user: serializeUser(user) }));
});

router.get("/auth/me", async (req, res): Promise<void> => {
  const userId = req.headers["x-user-id"] as string;
  if (!userId) {
    res.status(401).json({ status: "error", message: "Unauthorized" });
    return;
  }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.telegram_id, userId));
  if (!user) {
    res.status(401).json({ status: "error", message: "User not found" });
    return;
  }

  await db.update(usersTable).set({ last_active: new Date() }).where(eq(usersTable.id, user.id));
  res.json(GetMeResponse.parse(serializeUser(user)));
});

export default router;
