import { useState } from "react";
import {
  useAdminGetStats, useAdminGetDeposits, useAdminGetWithdrawals,
  useAdminGetUsers, useAdminGetGames,
  useAdminApproveDeposit, useAdminRejectDeposit,
  useAdminApproveWithdrawal, useAdminRejectWithdrawal,
} from "@workspace/api-client-react";
import { useStore } from "@/store";
import { Shield, Check, X, BarChart3, ArrowDownToLine, ArrowUpFromLine, Users, Gamepad2 } from "lucide-react";
import { toast } from "sonner";
import { Link } from "wouter";

const ADMIN_HEADERS = { "x-admin-key": "LUCY_ADMIN_7014351193" };

type Tab = "stats" | "deposits" | "withdrawals" | "users" | "games";

export default function Admin() {
  const user = useStore((s) => s.user);
  const [tab, setTab] = useState<Tab>("stats");

  if (user?.telegram_id !== "7014351193") {
    return (
      <div className="flex flex-col items-center justify-center h-full p-8 gap-6">
        <Shield className="w-16 h-16 text-destructive" />
        <h1 className="text-2xl font-bold text-destructive text-center">Access Denied</h1>
        <p className="text-muted-foreground text-center text-sm">Admin panel is restricted.</p>
        <Link href="/" className="px-6 py-3 rounded-xl bg-primary text-black font-bold">
          Return Home
        </Link>
      </div>
    );
  }

  const { data: stats, refetch: refetchStats } = useAdminGetStats({
    request: { headers: ADMIN_HEADERS },
    query: { enabled: tab === "stats", refetchInterval: tab === "stats" ? 10000 : false },
  });
  const { data: deps, refetch: refetchDeps } = useAdminGetDeposits({
    request: { headers: ADMIN_HEADERS },
    query: { enabled: tab === "deposits" },
  });
  const { data: withs, refetch: refetchWiths } = useAdminGetWithdrawals({
    request: { headers: ADMIN_HEADERS },
    query: { enabled: tab === "withdrawals" },
  });
  const { data: usersData } = useAdminGetUsers({
    request: { headers: ADMIN_HEADERS },
    query: { enabled: tab === "users" },
  });
  const { data: gamesData } = useAdminGetGames({
    request: { headers: ADMIN_HEADERS },
    query: { enabled: tab === "games" },
  });

  const approveDep = useAdminApproveDeposit({ request: { headers: ADMIN_HEADERS } });
  const rejectDep = useAdminRejectDeposit({ request: { headers: ADMIN_HEADERS } });
  const approveWith = useAdminApproveWithdrawal({ request: { headers: ADMIN_HEADERS } });
  const rejectWith = useAdminRejectWithdrawal({ request: { headers: ADMIN_HEADERS } });

  const handleDep = async (action: "approve" | "reject", id: number) => {
    try {
      if (action === "approve") await approveDep.mutateAsync({ id });
      else await rejectDep.mutateAsync({ id });
      toast.success(`Deposit ${action}d ✅`);
      refetchDeps();
    } catch (err: any) {
      toast.error(err.message || "Error");
    }
  };

  const handleWith = async (action: "approve" | "reject", id: number) => {
    try {
      if (action === "approve") await approveWith.mutateAsync({ id });
      else await rejectWith.mutateAsync({ id });
      toast.success(`Withdrawal ${action}d ✅`);
      refetchWiths();
    } catch (err: any) {
      toast.error(err.message || "Error");
    }
  };

  const tabs: { key: Tab; label: string; icon: any; badge?: number }[] = [
    { key: "stats", label: "Stats", icon: BarChart3 },
    { key: "deposits", label: "Deposits", icon: ArrowDownToLine, badge: deps?.deposits.filter(d => d.status === "pending").length },
    { key: "withdrawals", label: "Withdrawals", icon: ArrowUpFromLine, badge: withs?.withdrawals.filter(w => w.status === "pending").length },
    { key: "users", label: "Users", icon: Users },
    { key: "games", label: "Games", icon: Gamepad2 },
  ];

  return (
    <div className="flex flex-col h-screen overflow-hidden">
      {/* Top Header */}
      <div className="px-4 pt-6 pb-3 border-b border-white/5">
        <h1 className="text-xl font-black text-primary flex items-center gap-2">
          <Shield className="w-5 h-5" /> Admin Dashboard
        </h1>
      </div>

      {/* Tab Bar */}
      <div className="flex overflow-x-auto gap-1.5 px-4 py-2 border-b border-white/5 hide-scrollbar">
        {tabs.map(({ key, label, icon: Icon, badge }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`relative flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
              tab === key ? "bg-primary text-black" : "bg-white/10 text-white hover:bg-white/15"
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            {label}
            {badge !== undefined && badge > 0 && (
              <span className="ml-0.5 bg-red-500 text-white text-[9px] font-black px-1.5 py-0.5 rounded-full">
                {badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4 pb-8 hide-scrollbar">

        {/* ── Stats ── */}
        {tab === "stats" && (
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: "Total Users", value: stats?.total_users ?? "—" },
              { label: "Active Today", value: stats?.active_users_today ?? "—" },
              { label: "Pending Deposits", value: stats?.pending_deposits ?? "—", color: "text-yellow-400" },
              { label: "Pending Withdrawals", value: stats?.pending_withdrawals ?? "—", color: "text-yellow-400" },
              { label: "Real Balances", value: stats ? `${stats.total_real_balance.toFixed(2)} ETB` : "—", color: "text-green-400" },
              { label: "Bonus Balances", value: stats ? `${stats.total_bonus_balance.toFixed(2)} ETB` : "—", color: "text-primary" },
              { label: "Active Rooms", value: stats?.active_rooms ?? "—" },
              { label: "Rounds Today", value: stats?.total_rounds_today ?? "—" },
            ].map(({ label, value, color }) => (
              <div key={label} className="glass-panel p-4 rounded-xl">
                <p className="text-[11px] text-muted-foreground mb-1">{label}</p>
                <p className={`text-xl font-black ${color || "text-white"}`}>{value}</p>
              </div>
            ))}
            <div className="glass-panel p-4 rounded-xl col-span-2 border border-primary/30 bg-primary/5">
              <p className="text-sm text-muted-foreground mb-1">💰 House Cut (Profit)</p>
              <p className="text-3xl font-black text-primary">{stats ? `${stats.house_cut_total.toFixed(2)} ETB` : "—"}</p>
            </div>
          </div>
        )}

        {/* ── Deposits ── */}
        {tab === "deposits" && (
          <div className="flex flex-col gap-3">
            {!deps?.deposits.length && (
              <div className="text-center text-muted-foreground py-10">No deposits yet.</div>
            )}
            {deps?.deposits.map(d => (
              <div
                key={d.id}
                className={`glass-panel p-4 rounded-xl border-l-4 ${
                  d.status === "pending" ? "border-l-yellow-500" :
                  d.status === "approved" ? "border-l-green-500" : "border-l-red-500"
                }`}
              >
                <div className="flex justify-between items-center mb-1">
                  <span className="font-bold text-white">@{d.username}</span>
                  <span className="font-bold text-green-400 text-lg">+{d.amount} ETB</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {d.method.toUpperCase()} · {new Date(d.created_at).toLocaleString()} · <span className="capitalize">{d.status}</span>
                </p>
                {d.sms_text && (
                  <div className="mt-2 bg-black/40 p-2.5 rounded-lg text-xs font-mono text-white/70 break-all">
                    {d.sms_text}
                  </div>
                )}
                {d.status === "pending" && (
                  <div className="flex gap-2 mt-3">
                    <button
                      onClick={() => handleDep("approve", d.id)}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-green-500/20 text-green-400 text-sm font-bold hover:bg-green-500/30 transition"
                    >
                      <Check className="w-4 h-4" /> Approve
                    </button>
                    <button
                      onClick={() => handleDep("reject", d.id)}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-red-500/20 text-red-400 text-sm font-bold hover:bg-red-500/30 transition"
                    >
                      <X className="w-4 h-4" /> Reject
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* ── Withdrawals ── */}
        {tab === "withdrawals" && (
          <div className="flex flex-col gap-3">
            {!withs?.withdrawals.length && (
              <div className="text-center text-muted-foreground py-10">No withdrawals yet.</div>
            )}
            {withs?.withdrawals.map(w => (
              <div
                key={w.id}
                className={`glass-panel p-4 rounded-xl border-l-4 ${
                  w.status === "pending" ? "border-l-yellow-500" :
                  w.status === "approved" ? "border-l-green-500" : "border-l-red-500"
                }`}
              >
                <div className="flex justify-between items-center mb-1">
                  <span className="font-bold text-white">@{w.username}</span>
                  <span className="font-bold text-red-400 text-lg">-{w.amount} ETB</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  📱 {w.phone_number} · {new Date(w.created_at).toLocaleString()} · <span className="capitalize">{w.status}</span>
                </p>
                {w.status === "pending" && (
                  <div className="flex gap-2 mt-3">
                    <button
                      onClick={() => handleWith("approve", w.id)}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-green-500/20 text-green-400 text-sm font-bold hover:bg-green-500/30 transition"
                    >
                      <Check className="w-4 h-4" /> Approve
                    </button>
                    <button
                      onClick={() => handleWith("reject", w.id)}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-red-500/20 text-red-400 text-sm font-bold hover:bg-red-500/30 transition"
                    >
                      <X className="w-4 h-4" /> Reject
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* ── Users ── */}
        {tab === "users" && (
          <div className="flex flex-col gap-2">
            {!usersData?.users.length && (
              <div className="text-center text-muted-foreground py-10">No users yet.</div>
            )}
            {usersData?.users.map(u => (
              <div key={u.id} className="glass-panel p-3 rounded-xl flex items-center justify-between">
                <div>
                  <p className="font-bold text-white text-sm">@{u.username}
                    {u.is_premium && <span className="ml-2 text-[10px] bg-primary/20 text-primary px-1.5 py-0.5 rounded-full">PREMIUM</span>}
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    Refs: {u.referral_count} · Joined: {new Date(u.created_at).toLocaleDateString()}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-green-400">{u.real_balance.toFixed(2)}</p>
                  <p className="text-sm font-bold text-primary">{u.bonus_balance.toFixed(2)}</p>
                  <p className="text-[9px] text-muted-foreground">Real / Bonus ETB</p>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ── Games ── */}
        {tab === "games" && (
          <div className="flex flex-col gap-2">
            <div className="glass-panel p-3 rounded-xl flex items-center justify-between mb-2">
              <span className="text-muted-foreground text-sm">Total House Cut</span>
              <span className="font-black text-primary text-lg">{gamesData?.total_house_cut.toFixed(2)} ETB</span>
            </div>
            {!gamesData?.games.length && (
              <div className="text-center text-muted-foreground py-10">No finished games yet.</div>
            )}
            {gamesData?.games.map(g => (
              <div key={g.id} className="glass-panel p-3 rounded-xl">
                <div className="flex justify-between items-center mb-1">
                  <span className="text-xs font-mono text-muted-foreground">#{g.round_id}</span>
                  <span className="text-xs font-bold text-white">{g.bet_amount} ETB × {g.player_count}</span>
                </div>
                <div className="flex justify-between items-center">
                  <div>
                    <p className="text-sm font-bold text-white">🏆 @{g.winner_username ?? "—"}</p>
                    <p className="text-xs text-muted-foreground">{g.balls_called} balls called</p>
                  </div>
                  <div className="text-right">
                    <p className="text-primary font-bold">{(g.prize ?? 0).toFixed(2)} ETB</p>
                    <p className="text-[10px] text-muted-foreground">House: {g.house_cut.toFixed(2)}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

      </div>
    </div>
  );
}
