import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, calledNumbersTable, usersTable, withdrawalRequestsTable } from "@workspace/db";
import {
  AdminCallNumberResponse,
  AdminResetResponse,
  ApproveDepositBody,
  ApproveDepositResponse,
  AdminGetUsersResponse,
  GetWithdrawRequestsResponse,
  ApproveWithdrawBody,
  ApproveWithdrawResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.post("/admin/call", async (_req, res): Promise<void> => {
  const rows = await db.select().from(calledNumbersTable);
  const calledNums = new Set(rows.map((r) => r.number));

  const available: number[] = [];
  for (let n = 1; n <= 70; n++) {
    if (!calledNums.has(n)) available.push(n);
  }

  if (available.length === 0) {
    res.json(AdminCallNumberResponse.parse({
      status: "finished",
      message: "ሁሉም ቁጥሮች ወጥተዋል!",
      history: Array.from(calledNums),
    }));
    return;
  }

  const newNum = available[Math.floor(Math.random() * available.length)];
  await db.insert(calledNumbersTable).values({ number: newNum });

  const allCalled = [...Array.from(calledNums), newNum];

  res.json(AdminCallNumberResponse.parse({
    status: "called",
    new_number: newNum,
    history: allCalled,
  }));
});

router.post("/admin/reset", async (_req, res): Promise<void> => {
  await db.delete(calledNumbersTable);
  res.json(AdminResetResponse.parse({ status: "success", message: "ጨዋታው እንደ አዲስ ጀምሯል" }));
});

router.post("/admin/approve-deposit", async (req, res): Promise<void> => {
  const parsed = ApproveDepositBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ status: "error", message: parsed.error.message });
    return;
  }

  const { user_id } = parsed.data;
  const [user] = await db.select().from(usersTable).where(eq(usersTable.user_id, user_id));
  if (!user) {
    res.json(ApproveDepositResponse.parse({ status: "error", message: "ተጠቃሚው አልተገኘም" }));
    return;
  }

  const newBalance = user.balance + 100;
  await db.update(usersTable).set({ balance: newBalance, has_deposited: true }).where(eq(usersTable.user_id, user_id));

  res.json(ApproveDepositResponse.parse({ status: "success", new_balance: newBalance }));
});

router.get("/admin/users", async (_req, res): Promise<void> => {
  const users = await db.select().from(usersTable);
  res.json(AdminGetUsersResponse.parse({ users }));
});

router.get("/admin/withdraw-requests", async (_req, res): Promise<void> => {
  const requests = await db
    .select({
      id: withdrawalRequestsTable.id,
      user_id: withdrawalRequestsTable.user_id,
      amount: withdrawalRequestsTable.amount,
      status: withdrawalRequestsTable.status,
      created_at: withdrawalRequestsTable.created_at,
    })
    .from(withdrawalRequestsTable)
    .where(eq(withdrawalRequestsTable.status, "pending"));

  const userIds = [...new Set(requests.map((r) => r.user_id))];
  const usersMap: Record<string, string> = {};
  for (const uid of userIds) {
    const [u] = await db.select().from(usersTable).where(eq(usersTable.user_id, uid));
    if (u) usersMap[uid] = u.username;
  }

  const result = requests.map((r) => ({
    ...r,
    username: usersMap[r.user_id] ?? r.user_id,
    created_at: r.created_at.toISOString(),
  }));

  res.json(GetWithdrawRequestsResponse.parse({ requests: result }));
});

router.post("/admin/approve-withdraw", async (req, res): Promise<void> => {
  const parsed = ApproveWithdrawBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ status: "error", message: parsed.error.message });
    return;
  }

  const { request_id } = parsed.data;
  const [wr] = await db.select().from(withdrawalRequestsTable).where(eq(withdrawalRequestsTable.id, request_id));
  if (!wr) {
    res.json(ApproveWithdrawResponse.parse({ status: "error", message: "ጥያቄው አልተገኘም" }));
    return;
  }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.user_id, wr.user_id));
  if (!user) {
    res.json(ApproveWithdrawResponse.parse({ status: "error", message: "ተጠቃሚው አልተገኘም" }));
    return;
  }

  const newBalance = Math.max(0, user.balance - wr.amount);
  await db.update(usersTable).set({ balance: newBalance }).where(eq(usersTable.user_id, wr.user_id));
  await db.update(withdrawalRequestsTable).set({ status: "approved" }).where(eq(withdrawalRequestsTable.id, request_id));

  res.json(ApproveWithdrawResponse.parse({ status: "success", message: "ጥያቄው ተፈቅዷል" }));
});

export default router;
