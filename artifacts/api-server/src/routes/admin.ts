import { Router, type IRouter, type Request, type Response } from "express";
import { eq, desc, sum, sql } from "drizzle-orm";
import crypto from "crypto";
import {
  db, usersTable, depositsTable, withdrawalsTable, transactionsTable,
  gameRoundsTable, houseCutTable, referralsTable
} from "@workspace/db";

// ── JWT helpers (no extra deps — uses Node built-in crypto) ──────────────────
const ADMIN_SECRET  = process.env.JWT_SECRET        || "lucy_bingo_jwt_secret_change_me";
const ADMIN_USER    = process.env.ADMIN_USERNAME    || "lucy_admin";
const ADMIN_PASS    = process.env.ADMIN_PASSWORD    || "LucyAdmin2024!";
const TOKEN_TTL_MS  = 24 * 60 * 60 * 1000; // 24 h

function signAdminToken(): string {
  const payload = JSON.stringify({ role: "admin", exp: Date.now() + TOKEN_TTL_MS });
  const data    = Buffer.from(payload).toString("base64url");
  const sig     = crypto.createHmac("sha256", ADMIN_SECRET).update(data).digest("base64url");
  return `${data}.${sig}`;
}

function verifyAdminToken(raw: string): boolean {
  try {
    const [data, sig] = raw.split(".");
    if (!data || !sig) return false;
    const expected = crypto.createHmac("sha256", ADMIN_SECRET).update(data).digest("base64url");
    if (sig !== expected) return false;
    const { exp } = JSON.parse(Buffer.from(data, "base64url").toString());
    return Date.now() < exp;
  } catch { return false; }
}

// Accept either the new JWT bearer token or the legacy static key
function isAdmin(req: Request): boolean {
  const auth = req.headers["authorization"];
  if (auth?.startsWith("Bearer ")) {
    return verifyAdminToken(auth.slice(7));
  }
  return req.headers["x-admin-key"] === "LUCY_ADMIN_7014351193";
}

function forbidden(res: Response): void {
  res.status(403).json({ status: "error", message: "Forbidden" });
}

const router: IRouter = Router();

// ── Admin Login ───────────────────────────────────────────────────────────────
router.post("/admin/login", (req, res): void => {
  const { username, password } = req.body ?? {};
  if (username === ADMIN_USER && password === ADMIN_PASS) {
    res.json({ status: "success", token: signAdminToken() });
  } else {
    res.status(401).json({ status: "error", message: "Invalid credentials" });
  }
});

// ── Stats ─────────────────────────────────────────────────────────────────────
router.get("/admin/stats", async (req, res): Promise<void> => {
  if (!isAdmin(req)) { forbidden(res); return; }

  const users       = await db.select().from(usersTable);
  const pendingDeps = await db.select().from(depositsTable).where(eq(depositsTable.status, "pending"));
  const pendingWds  = await db.select().from(withdrawalsTable).where(eq(withdrawalsTable.status, "pending"));
  const houseCuts   = await db.select().from(houseCutTable);
  const rounds      = await db.select().from(gameRoundsTable);

  const today      = new Date().toISOString().slice(0, 10);
  const activeToday = users.filter(u => u.last_active.toISOString().slice(0, 10) === today).length;
  const totalReal   = users.reduce((s, u) => s + u.real_balance, 0);
  const totalBonus  = users.reduce((s, u) => s + u.bonus_balance, 0);
  const houseCutTotal = houseCuts.reduce((s, h) => s + h.amount, 0);

  res.json({
    total_users:         users.length,
    active_users_today:  activeToday,
    total_real_balance:  totalReal,
    total_bonus_balance: totalBonus,
    total_system_balance: totalReal + totalBonus,
    pending_deposits:    pendingDeps.length,
    pending_withdrawals: pendingWds.length,
    house_cut_total:     houseCutTotal,
    active_rooms:        rounds.filter(r => r.status === "active").length,
    total_rounds_today:  rounds.filter(r => r.created_at.toISOString().slice(0, 10) === today).length,
  });
});

// ── Deposits ──────────────────────────────────────────────────────────────────
router.get("/admin/deposits", async (req, res): Promise<void> => {
  if (!isAdmin(req)) { forbidden(res); return; }

  const deps = await db.select().from(depositsTable).orderBy(desc(depositsTable.created_at)).limit(200);
  const result = await Promise.all(deps.map(async d => {
    const [u] = await db.select().from(usersTable).where(eq(usersTable.id, d.user_id));
    return {
      id: d.id, user_id: d.user_id,
      username: u?.username ?? "Unknown",
      full_name: u?.full_name ?? "",
      amount: d.amount, method: d.method, sms_text: d.sms_text,
      status: d.status,
      created_at: d.created_at.toISOString(),
      reviewed_at: d.reviewed_at?.toISOString() ?? null,
    };
  }));
  res.json({ deposits: result });
});

router.post("/admin/deposits/:id/approve", async (req, res): Promise<void> => {
  if (!isAdmin(req)) { forbidden(res); return; }

  const id  = parseInt(req.params.id);
  const [dep] = await db.select().from(depositsTable).where(eq(depositsTable.id, id));
  if (!dep || dep.status !== "pending") { res.status(404).json({ status: "error", message: "Not found or already reviewed" }); return; }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, dep.user_id));
  if (!user) { res.status(404).json({ status: "error", message: "User not found" }); return; }

  const newLifetime  = user.lifetime_deposit + dep.amount;
  const isPremiumNow = newLifetime >= 50;

  if (user.lifetime_deposit >= 50) {
    await db.update(usersTable).set({ real_balance: user.real_balance + dep.amount, lifetime_deposit: newLifetime }).where(eq(usersTable.id, user.id));
  } else if (isPremiumNow) {
    await db.update(usersTable).set({ real_balance: user.real_balance + dep.amount, lifetime_deposit: newLifetime, is_premium: true }).where(eq(usersTable.id, user.id));
  } else {
    await db.update(usersTable).set({ bonus_balance: user.bonus_balance + dep.amount, lifetime_deposit: newLifetime }).where(eq(usersTable.id, user.id));
  }

  await db.update(depositsTable).set({ status: "approved", reviewed_at: new Date() }).where(eq(depositsTable.id, id));
  await db.insert(transactionsTable).values({ user_id: user.id, type: "deposit", amount: dep.amount, status: "completed", description: `Deposit via ${dep.method} approved` });

  // Referrer daily 2 ETB reward
  const [ref] = await db.select().from(referralsTable).where(eq(referralsTable.referred_id, user.id));
  if (ref) {
    const today = new Date().toISOString().slice(0, 10);
    if (ref.last_reward_date !== today) {
      const [referrer] = await db.select().from(usersTable).where(eq(usersTable.id, ref.referrer_id));
      if (referrer) {
        await db.update(usersTable).set({ bonus_balance: referrer.bonus_balance + 2 }).where(eq(usersTable.id, referrer.id));
        await db.update(referralsTable).set({ total_earned: ref.total_earned + 2, last_reward_date: today }).where(eq(referralsTable.id, ref.id));
        await db.insert(transactionsTable).values({ user_id: referrer.id, type: "referral", amount: 2, status: "completed", description: `Referral reward from @${user.username}` });
      }
    }
  }

  res.json({ status: "success", message: "ገቢ ተፈቅዷል ✅" });
});

router.post("/admin/deposits/:id/reject", async (req, res): Promise<void> => {
  if (!isAdmin(req)) { forbidden(res); return; }
  const id = parseInt(req.params.id);
  await db.update(depositsTable).set({ status: "rejected", reviewed_at: new Date() }).where(eq(depositsTable.id, id));
  res.json({ status: "success", message: "ገቢ ተቀልዷል ❌" });
});

// ── Withdrawals ───────────────────────────────────────────────────────────────
router.get("/admin/withdrawals", async (req, res): Promise<void> => {
  if (!isAdmin(req)) { forbidden(res); return; }
  const wds = await db.select().from(withdrawalsTable).orderBy(desc(withdrawalsTable.created_at)).limit(200);
  const result = await Promise.all(wds.map(async w => {
    const [u] = await db.select().from(usersTable).where(eq(usersTable.id, w.user_id));
    return {
      id: w.id, user_id: w.user_id,
      username: u?.username ?? "Unknown",
      full_name: u?.full_name ?? "",
      real_balance: u?.real_balance ?? 0,
      bonus_balance: u?.bonus_balance ?? 0,
      amount: w.amount, phone_number: w.phone_number,
      status: w.status,
      created_at: w.created_at.toISOString(),
      reviewed_at: w.reviewed_at?.toISOString() ?? null,
    };
  }));
  res.json({ withdrawals: result });
});

router.post("/admin/withdrawals/:id/approve", async (req, res): Promise<void> => {
  if (!isAdmin(req)) { forbidden(res); return; }
  const id  = parseInt(req.params.id);
  const [wd] = await db.select().from(withdrawalsTable).where(eq(withdrawalsTable.id, id));
  if (!wd || wd.status !== "pending") { res.status(404).json({ status: "error", message: "Not found or already reviewed" }); return; }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, wd.user_id));
  if (!user) { res.status(404).json({ status: "error", message: "User not found" }); return; }

  const isPremium  = user.lifetime_deposit >= 50;
  const currentBal = isPremium ? user.real_balance : user.bonus_balance;
  if (currentBal < wd.amount) { res.status(400).json({ status: "error", message: "Insufficient balance" }); return; }

  if (isPremium) {
    await db.update(usersTable).set({ real_balance: currentBal - wd.amount }).where(eq(usersTable.id, user.id));
  } else {
    await db.update(usersTable).set({ bonus_balance: currentBal - wd.amount }).where(eq(usersTable.id, user.id));
  }
  await db.update(withdrawalsTable).set({ status: "approved", reviewed_at: new Date() }).where(eq(withdrawalsTable.id, id));
  await db.insert(transactionsTable).values({ user_id: user.id, type: "withdrawal", amount: -wd.amount, status: "completed", description: `Withdrawal to ${wd.phone_number} approved` });
  res.json({ status: "success", message: "ማውጣት ተፈቅዷል ✅" });
});

router.post("/admin/withdrawals/:id/reject", async (req, res): Promise<void> => {
  if (!isAdmin(req)) { forbidden(res); return; }
  const id = parseInt(req.params.id);
  await db.update(withdrawalsTable).set({ status: "rejected", reviewed_at: new Date() }).where(eq(withdrawalsTable.id, id));
  res.json({ status: "success", message: "ማውጣት ተቀልዷል ❌" });
});

// ── Users ─────────────────────────────────────────────────────────────────────
router.get("/admin/users", async (req, res): Promise<void> => {
  if (!isAdmin(req)) { forbidden(res); return; }

  const users = await db.select().from(usersTable).orderBy(desc(usersTable.created_at));
  const result = await Promise.all(users.map(async u => {
    const refs = await db.select().from(referralsTable).where(eq(referralsTable.referrer_id, u.id));
    const totalReferralEarned = refs.reduce((s, r) => s + r.total_earned, 0);
    return {
      id: u.id, telegram_id: u.telegram_id, username: u.username, full_name: u.full_name,
      real_balance: u.real_balance, bonus_balance: u.bonus_balance,
      lifetime_deposit: u.lifetime_deposit, is_premium: u.is_premium,
      is_banned: u.is_banned,
      referral_count: refs.length,
      total_referral_earned: totalReferralEarned,
      last_active: u.last_active.toISOString(),
      created_at: u.created_at.toISOString(),
    };
  }));
  res.json({ users: result, total: result.length });
});

router.post("/admin/users/:id/toggle-ban", async (req, res): Promise<void> => {
  if (!isAdmin(req)) { forbidden(res); return; }
  const id = parseInt(req.params.id);
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, id));
  if (!user) { res.status(404).json({ status: "error", message: "User not found" }); return; }
  const newBanned = !user.is_banned;
  await db.update(usersTable).set({ is_banned: newBanned }).where(eq(usersTable.id, id));
  res.json({ status: "success", is_banned: newBanned, message: newBanned ? "User banned 🔒" : "User unbanned ✅" });
});

router.put("/admin/users/:id/balance", async (req, res): Promise<void> => {
  if (!isAdmin(req)) { forbidden(res); return; }
  const id    = parseInt(req.params.id);
  const { wallet_type, delta } = req.body ?? {};
  if (!["real", "bonus"].includes(wallet_type) || typeof delta !== "number") {
    res.status(400).json({ status: "error", message: "Invalid payload. Provide wallet_type (real|bonus) and delta (number)" });
    return;
  }
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, id));
  if (!user) { res.status(404).json({ status: "error", message: "User not found" }); return; }

  if (wallet_type === "real") {
    const newBal = Math.max(0, user.real_balance + delta);
    await db.update(usersTable).set({ real_balance: newBal }).where(eq(usersTable.id, id));
    await db.insert(transactionsTable).values({ user_id: id, type: "adjustment", amount: delta, status: "completed", description: `Admin balance adjustment (real): ${delta > 0 ? "+" : ""}${delta} ETB` });
    res.json({ status: "success", new_balance: newBal, message: "Real balance updated ✅" });
  } else {
    const newBal = Math.max(0, user.bonus_balance + delta);
    await db.update(usersTable).set({ bonus_balance: newBal }).where(eq(usersTable.id, id));
    await db.insert(transactionsTable).values({ user_id: id, type: "adjustment", amount: delta, status: "completed", description: `Admin balance adjustment (bonus): ${delta > 0 ? "+" : ""}${delta} ETB` });
    res.json({ status: "success", new_balance: newBal, message: "Bonus balance updated ✅" });
  }
});

// ── Games ─────────────────────────────────────────────────────────────────────
router.get("/admin/games", async (req, res): Promise<void> => {
  if (!isAdmin(req)) { forbidden(res); return; }

  const games = await db.select().from(gameRoundsTable)
    .where(eq(gameRoundsTable.status, "finished"))
    .orderBy(desc(gameRoundsTable.finished_at))
    .limit(300);
  const cuts        = await db.select().from(houseCutTable);
  const totalHouseCut = cuts.reduce((s, c) => s + c.amount, 0);

  const result = games.map(g => ({
    id: g.id, round_id: g.round_id, room_id: g.room_id,
    bet_amount: g.bet_amount, player_count: g.player_count,
    pot: g.pot, house_cut: g.house_cut,
    winner_username: g.winner_username ?? null,
    prize: g.prize ?? null,
    balls_called: g.balls_called,
    finished_at: g.finished_at?.toISOString() ?? g.created_at.toISOString(),
  }));

  res.json({ games: result, total: result.length, total_house_cut: totalHouseCut });
});

export default router;
