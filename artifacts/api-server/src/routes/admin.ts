import { Router, type IRouter } from "express";
import { eq, desc } from "drizzle-orm";
import {
  db, usersTable, depositsTable, withdrawalsTable, transactionsTable,
  gameRoundsTable, houseCutTable, referralsTable
} from "@workspace/db";
import {
  AdminGetStatsResponse, AdminGetDepositsResponse, AdminApproveDepositResponse,
  AdminRejectDepositResponse, AdminGetWithdrawalsResponse, AdminApproveWithdrawalResponse,
  AdminRejectWithdrawalResponse, AdminGetUsersResponse, AdminGetGamesResponse,
} from "@workspace/api-zod";

const ADMIN_KEY = "LUCY_ADMIN_7014351193";
const router: IRouter = Router();

function isAdmin(req: any): boolean {
  return req.headers["x-admin-key"] === ADMIN_KEY;
}

router.get("/admin/stats", async (req, res): Promise<void> => {
  if (!isAdmin(req)) { res.status(403).json({ status: "error", message: "Forbidden" }); return; }

  const users = await db.select().from(usersTable);
  const pendingDeps = await db.select().from(depositsTable).where(eq(depositsTable.status, "pending"));
  const pendingWds = await db.select().from(withdrawalsTable).where(eq(withdrawalsTable.status, "pending"));
  const houseCuts = await db.select().from(houseCutTable);
  const rounds = await db.select().from(gameRoundsTable);

  const today = new Date().toISOString().slice(0, 10);
  const activeToday = users.filter(u => u.last_active.toISOString().slice(0, 10) === today).length;

  res.json(AdminGetStatsResponse.parse({
    total_users: users.length,
    active_users_today: activeToday,
    total_real_balance: users.reduce((s, u) => s + u.real_balance, 0),
    total_bonus_balance: users.reduce((s, u) => s + u.bonus_balance, 0),
    pending_deposits: pendingDeps.length,
    pending_withdrawals: pendingWds.length,
    house_cut_total: houseCuts.reduce((s, h) => s + h.amount, 0),
    active_rooms: rounds.filter(r => r.status === "active").length,
    total_rounds_today: rounds.filter(r => r.created_at.toISOString().slice(0, 10) === today).length,
  }));
});

router.get("/admin/deposits", async (req, res): Promise<void> => {
  if (!isAdmin(req)) { res.status(403).json({ status: "error", message: "Forbidden" }); return; }

  const deps = await db.select().from(depositsTable).orderBy(desc(depositsTable.created_at)).limit(100);
  const result = await Promise.all(deps.map(async d => {
    const [u] = await db.select().from(usersTable).where(eq(usersTable.id, d.user_id));
    return { id: d.id, user_id: d.user_id, username: u?.username ?? "Unknown", amount: d.amount, method: d.method, sms_text: d.sms_text, status: d.status, created_at: d.created_at.toISOString() };
  }));

  res.json(AdminGetDepositsResponse.parse({ deposits: result }));
});

router.post("/admin/deposits/:id/approve", async (req, res): Promise<void> => {
  if (!isAdmin(req)) { res.status(403).json({ status: "error", message: "Forbidden" }); return; }

  const id = parseInt(Array.isArray(req.params.id) ? req.params.id[0] : req.params.id);
  const [dep] = await db.select().from(depositsTable).where(eq(depositsTable.id, id));
  if (!dep) { res.status(404).json({ status: "error", message: "Not found" }); return; }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, dep.user_id));
  if (!user) { res.status(404).json({ status: "error", message: "User not found" }); return; }

  const newLifetime = user.lifetime_deposit + dep.amount;
  const isPremiumNow = newLifetime >= 50;

  if (user.lifetime_deposit >= 50) {
    await db.update(usersTable).set({ real_balance: user.real_balance + dep.amount, lifetime_deposit: newLifetime }).where(eq(usersTable.id, user.id));
  } else if (isPremiumNow) {
    // Threshold crossed — move future deposits to real
    await db.update(usersTable).set({ real_balance: user.real_balance + dep.amount, lifetime_deposit: newLifetime, is_premium: true }).where(eq(usersTable.id, user.id));
  } else {
    await db.update(usersTable).set({ bonus_balance: user.bonus_balance + dep.amount, lifetime_deposit: newLifetime }).where(eq(usersTable.id, user.id));
  }

  await db.update(depositsTable).set({ status: "approved", reviewed_at: new Date() }).where(eq(depositsTable.id, id));
  await db.insert(transactionsTable).values({ user_id: user.id, type: "deposit", amount: dep.amount, status: "completed", description: `Deposit via ${dep.method} approved` });

  // Referrer daily reward (2 ETB)
  const [ref] = await db.select().from(referralsTable).where(eq(referralsTable.referred_id, user.id));
  if (ref) {
    const today = new Date().toISOString().slice(0, 10);
    if (ref.last_reward_date !== today) {
      const [referrer] = await db.select().from(usersTable).where(eq(usersTable.id, ref.referrer_id));
      if (referrer) {
        await db.update(usersTable).set({ bonus_balance: referrer.bonus_balance + 2 }).where(eq(usersTable.id, referrer.id));
        await db.update(referralsTable).set({ total_earned: ref.total_earned + 2, last_reward_date: today }).where(eq(referralsTable.id, ref.id));
        await db.insert(transactionsTable).values({ user_id: referrer.id, type: "referral", amount: 2, status: "completed", description: `Referral reward from ${user.username}` });
      }
    }
  }

  res.json(AdminApproveDepositResponse.parse({ status: "success", message: "ገቢ ተፈቅዷል ✅" }));
});

router.post("/admin/deposits/:id/reject", async (req, res): Promise<void> => {
  if (!isAdmin(req)) { res.status(403).json({ status: "error", message: "Forbidden" }); return; }
  const id = parseInt(Array.isArray(req.params.id) ? req.params.id[0] : req.params.id);
  await db.update(depositsTable).set({ status: "rejected", reviewed_at: new Date() }).where(eq(depositsTable.id, id));
  res.json(AdminRejectDepositResponse.parse({ status: "success", message: "ገቢ ተቀልዷል ❌" }));
});

router.get("/admin/withdrawals", async (req, res): Promise<void> => {
  if (!isAdmin(req)) { res.status(403).json({ status: "error", message: "Forbidden" }); return; }
  const wds = await db.select().from(withdrawalsTable).orderBy(desc(withdrawalsTable.created_at)).limit(100);
  const result = await Promise.all(wds.map(async w => {
    const [u] = await db.select().from(usersTable).where(eq(usersTable.id, w.user_id));
    return { id: w.id, user_id: w.user_id, username: u?.username ?? "Unknown", amount: w.amount, phone_number: w.phone_number, status: w.status, created_at: w.created_at.toISOString() };
  }));
  res.json(AdminGetWithdrawalsResponse.parse({ withdrawals: result }));
});

router.post("/admin/withdrawals/:id/approve", async (req, res): Promise<void> => {
  if (!isAdmin(req)) { res.status(403).json({ status: "error", message: "Forbidden" }); return; }
  const id = parseInt(Array.isArray(req.params.id) ? req.params.id[0] : req.params.id);
  const [wd] = await db.select().from(withdrawalsTable).where(eq(withdrawalsTable.id, id));
  if (!wd) { res.status(404).json({ status: "error", message: "Not found" }); return; }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, wd.user_id));
  if (!user) { res.status(404).json({ status: "error", message: "User not found" }); return; }

  const isPremium = user.lifetime_deposit >= 50;
  const currentBal = isPremium ? user.real_balance : user.bonus_balance;
  const newBal = Math.max(0, currentBal - wd.amount);
  if (isPremium) {
    await db.update(usersTable).set({ real_balance: newBal }).where(eq(usersTable.id, user.id));
  } else {
    await db.update(usersTable).set({ bonus_balance: newBal }).where(eq(usersTable.id, user.id));
  }
  await db.update(withdrawalsTable).set({ status: "approved", reviewed_at: new Date() }).where(eq(withdrawalsTable.id, id));
  await db.insert(transactionsTable).values({ user_id: user.id, type: "withdrawal", amount: -wd.amount, status: "completed", description: `Withdrawal to ${wd.phone_number} approved` });
  res.json(AdminApproveWithdrawalResponse.parse({ status: "success", message: "ማውጣት ተፈቅዷል ✅" }));
});

router.post("/admin/withdrawals/:id/reject", async (req, res): Promise<void> => {
  if (!isAdmin(req)) { res.status(403).json({ status: "error", message: "Forbidden" }); return; }
  const id = parseInt(Array.isArray(req.params.id) ? req.params.id[0] : req.params.id);
  await db.update(withdrawalsTable).set({ status: "rejected", reviewed_at: new Date() }).where(eq(withdrawalsTable.id, id));
  res.json(AdminRejectWithdrawalResponse.parse({ status: "success", message: "ማውጣት ተቀልዷል ❌" }));
});

router.get("/admin/users", async (req, res): Promise<void> => {
  if (!isAdmin(req)) { res.status(403).json({ status: "error", message: "Forbidden" }); return; }
  const users = await db.select().from(usersTable).orderBy(desc(usersTable.created_at));
  const result = await Promise.all(users.map(async u => {
    const refs = await db.select().from(referralsTable).where(eq(referralsTable.referrer_id, u.id));
    return { id: u.id, telegram_id: u.telegram_id, username: u.username, full_name: u.full_name, real_balance: u.real_balance, bonus_balance: u.bonus_balance, lifetime_deposit: u.lifetime_deposit, is_premium: u.is_premium, referral_count: refs.length, created_at: u.created_at.toISOString() };
  }));
  res.json(AdminGetUsersResponse.parse({ users: result, total: result.length }));
});

router.get("/admin/games", async (req, res): Promise<void> => {
  if (!isAdmin(req)) { res.status(403).json({ status: "error", message: "Forbidden" }); return; }
  const games = await db.select().from(gameRoundsTable).where(eq(gameRoundsTable.status, "finished")).orderBy(desc(gameRoundsTable.finished_at)).limit(200);
  const cuts = await db.select().from(houseCutTable);
  const totalHouseCut = cuts.reduce((s, c) => s + c.amount, 0);
  const result = games.map(g => ({
    id: g.id,
    round_id: g.round_id,
    room_id: g.room_id,
    bet_amount: g.bet_amount,
    player_count: g.player_count,
    pot: g.pot,
    house_cut: g.house_cut,
    winner_username: g.winner_username ?? null,
    prize: g.prize ?? null,
    balls_called: g.balls_called,
    finished_at: g.finished_at?.toISOString() ?? g.created_at.toISOString(),
  }));
  res.json(AdminGetGamesResponse.parse({ games: result, total: result.length, total_house_cut: totalHouseCut }));
});

export default router;
