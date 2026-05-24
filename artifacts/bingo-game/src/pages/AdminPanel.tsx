import { useState, useEffect, useCallback, useRef } from "react";
import {
  Shield, LogOut, BarChart3, ArrowDownToLine, ArrowUpFromLine,
  Users, Gamepad2, Check, X, Search, RefreshCw, Lock,
  Eye, EyeOff, TrendingUp, Wallet, AlertCircle, Ban, UserCheck,
  SlidersHorizontal, ChevronDown, ChevronUp, Trophy, Hash,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────
interface Stats {
  total_users: number; active_users_today: number;
  total_real_balance: number; total_bonus_balance: number;
  total_system_balance: number; pending_deposits: number;
  pending_withdrawals: number; house_cut_total: number;
  active_rooms: number; total_rounds_today: number;
}
interface Deposit {
  id: number; user_id: number; username: string; full_name: string;
  amount: number; method: string; sms_text: string; status: string;
  created_at: string; reviewed_at: string | null;
}
interface Withdrawal {
  id: number; user_id: number; username: string; full_name: string;
  real_balance: number; bonus_balance: number;
  amount: number; phone_number: string; status: string;
  created_at: string; reviewed_at: string | null;
}
interface AdminUser {
  id: number; telegram_id: string; username: string; full_name: string;
  real_balance: number; bonus_balance: number; lifetime_deposit: number;
  is_premium: boolean; is_banned: boolean;
  referral_count: number; total_referral_earned: number;
  last_active: string; created_at: string;
}
interface Game {
  id: number; round_id: string; room_id: string;
  bet_amount: number; player_count: number;
  pot: number; house_cut: number;
  winner_username: string | null; prize: number | null;
  balls_called: number; finished_at: string;
}

type Tab = "stats" | "deposits" | "withdrawals" | "users" | "games";

// ─── Helpers ─────────────────────────────────────────────────────────────────
const LS_KEY = "lucy_admin_token";

function fmt(n: number) { return n.toFixed(2); }
function fmtDate(s: string) {
  return new Date(s).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    pending:  "bg-yellow-500/20 text-yellow-300 border border-yellow-500/30",
    approved: "bg-green-500/20  text-green-400  border border-green-500/30",
    rejected: "bg-red-500/20    text-red-400    border border-red-500/30",
  };
  return (
    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wide ${map[status] ?? "bg-white/10 text-white"}`}>
      {status}
    </span>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function AdminPanel() {
  const [token, setToken]       = useState<string | null>(() => localStorage.getItem(LS_KEY));
  const [tab, setTab]           = useState<Tab>("stats");
  const [toastMsg, setToastMsg] = useState<{ text: string; ok: boolean } | null>(null);

  // Login state
  const [user, setUser]         = useState("");
  const [pass, setPass]         = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loginErr, setLoginErr] = useState("");
  const [logging, setLogging]   = useState(false);

  // Data
  const [stats, setStats]             = useState<Stats | null>(null);
  const [deposits, setDeposits]       = useState<Deposit[]>([]);
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([]);
  const [users, setUsers]             = useState<AdminUser[]>([]);
  const [games, setGames]             = useState<Game[]>([]);
  const [totalHouseCut, setTotalHouseCut] = useState(0);

  // UI state
  const [loadingTab, setLoadingTab]         = useState(false);
  const [userSearch, setUserSearch]         = useState("");
  const [expandedDep, setExpandedDep]       = useState<number | null>(null);
  const [balModal, setBalModal]             = useState<{ user: AdminUser; wallet: "real" | "bonus" } | null>(null);
  const [balDelta, setBalDelta]             = useState("");
  const [pendingAction, setPendingAction]   = useState<number | null>(null);

  // Pending badge counts
  const pendingDeps  = deposits.filter(d => d.status === "pending").length;
  const pendingWiths = withdrawals.filter(w => w.status === "pending").length;

  // ── Toast ──────────────────────────────────────────────────────────────────
  const showToast = useCallback((text: string, ok = true) => {
    setToastMsg({ text, ok });
    setTimeout(() => setToastMsg(null), 3500);
  }, []);

  // ── API helper ────────────────────────────────────────────────────────────
  const api = useCallback(async (method: string, path: string, body?: object) => {
    const res = await fetch(`/api${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.status === 403 || res.status === 401) {
      localStorage.removeItem(LS_KEY);
      setToken(null);
      throw new Error("Session expired. Please log in again.");
    }
    return res.json();
  }, [token]);

  // ── Load tab data ─────────────────────────────────────────────────────────
  const loadTab = useCallback(async (t: Tab) => {
    if (!token) return;
    setLoadingTab(true);
    try {
      if (t === "stats") {
        const d = await api("GET", "/admin/stats");
        setStats(d);
      } else if (t === "deposits") {
        const d = await api("GET", "/admin/deposits");
        setDeposits(d.deposits ?? []);
      } else if (t === "withdrawals") {
        const d = await api("GET", "/admin/withdrawals");
        setWithdrawals(d.withdrawals ?? []);
      } else if (t === "users") {
        const d = await api("GET", "/admin/users");
        setUsers(d.users ?? []);
      } else if (t === "games") {
        const d = await api("GET", "/admin/games");
        setGames(d.games ?? []);
        setTotalHouseCut(d.total_house_cut ?? 0);
      }
    } catch (e: any) { showToast(e.message || "Load failed", false); }
    finally { setLoadingTab(false); }
  }, [token, api, showToast]);

  // auto-refresh stats every 15s
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => {
    if (!token) return;
    loadTab(tab);
    if (tab === "stats") {
      timerRef.current = setInterval(() => loadTab("stats"), 15000);
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [token, tab]); // eslint-disable-line

  // ── Login ─────────────────────────────────────────────────────────────────
  const login = async () => {
    setLoginErr(""); setLogging(true);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: user, password: pass }),
      });
      const data = await res.json();
      if (!res.ok) { setLoginErr(data.message || "Invalid credentials"); return; }
      localStorage.setItem(LS_KEY, data.token);
      setToken(data.token);
    } catch { setLoginErr("Network error — is the server running?"); }
    finally { setLogging(false); }
  };

  const logout = () => {
    localStorage.removeItem(LS_KEY);
    setToken(null);
    setStats(null); setDeposits([]); setWithdrawals([]); setUsers([]); setGames([]);
  };

  // ── Deposit actions ───────────────────────────────────────────────────────
  const handleDeposit = async (action: "approve" | "reject", id: number) => {
    setPendingAction(id);
    try {
      const d = await api("POST", `/admin/deposits/${id}/${action}`);
      showToast(d.message || `Deposit ${action}d`);
      setDeposits(prev => prev.map(dep => dep.id === id ? { ...dep, status: action === "approve" ? "approved" : "rejected" } : dep));
    } catch (e: any) { showToast(e.message || "Error", false); }
    finally { setPendingAction(null); }
  };

  // ── Withdrawal actions ────────────────────────────────────────────────────
  const handleWithdrawal = async (action: "approve" | "reject", id: number) => {
    setPendingAction(id);
    try {
      const d = await api("POST", `/admin/withdrawals/${id}/${action}`);
      showToast(d.message || `Withdrawal ${action}d`);
      setWithdrawals(prev => prev.map(w => w.id === id ? { ...w, status: action === "approve" ? "approved" : "rejected" } : w));
    } catch (e: any) { showToast(e.message || "Error", false); }
    finally { setPendingAction(null); }
  };

  // ── Ban toggle ────────────────────────────────────────────────────────────
  const handleBan = async (u: AdminUser) => {
    setPendingAction(u.id);
    try {
      const d = await api("POST", `/admin/users/${u.id}/toggle-ban`);
      showToast(d.message || "Done");
      setUsers(prev => prev.map(x => x.id === u.id ? { ...x, is_banned: d.is_banned } : x));
    } catch (e: any) { showToast(e.message || "Error", false); }
    finally { setPendingAction(null); }
  };

  // ── Balance adjust ────────────────────────────────────────────────────────
  const handleBalanceAdjust = async () => {
    if (!balModal) return;
    const delta = parseFloat(balDelta);
    if (isNaN(delta) || delta === 0) { showToast("Enter a non-zero amount (use negative to deduct)", false); return; }
    setPendingAction(balModal.user.id);
    try {
      const d = await api("PUT", `/admin/users/${balModal.user.id}/balance`, { wallet_type: balModal.wallet, delta });
      showToast(d.message || "Balance updated");
      setUsers(prev => prev.map(x => {
        if (x.id !== balModal.user.id) return x;
        return balModal.wallet === "real"
          ? { ...x, real_balance: d.new_balance }
          : { ...x, bonus_balance: d.new_balance };
      }));
      setBalModal(null); setBalDelta("");
    } catch (e: any) { showToast(e.message || "Error", false); }
    finally { setPendingAction(null); }
  };

  // ── Tab config ────────────────────────────────────────────────────────────
  const tabs: { key: Tab; label: string; amharic: string; icon: any; badge?: number }[] = [
    { key: "stats",       label: "Stats",       amharic: "ስታቲስቲክስ", icon: BarChart3 },
    { key: "deposits",    label: "Deposits",    amharic: "ገቢዎች",     icon: ArrowDownToLine, badge: pendingDeps },
    { key: "withdrawals", label: "Withdrawals", amharic: "ወጪዎች",     icon: ArrowUpFromLine, badge: pendingWiths },
    { key: "users",       label: "Users",       amharic: "ተጠቃሚዎች",  icon: Users },
    { key: "games",       label: "Games",       amharic: "ጨዋታዎች",   icon: Gamepad2 },
  ];

  const filteredUsers = users.filter(u =>
    !userSearch || u.username.toLowerCase().includes(userSearch.toLowerCase()) ||
    u.full_name.toLowerCase().includes(userSearch.toLowerCase()) ||
    u.telegram_id.includes(userSearch)
  );

  // ── Login Screen ──────────────────────────────────────────────────────────
  if (!token) {
    return (
      <div className="min-h-screen bg-[hsl(220,25%,4%)] flex items-center justify-center p-4">
        <div className="w-full max-w-sm">
          {/* Logo */}
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-primary/10 border border-primary/20 mb-4">
              <Shield className="w-10 h-10 text-primary" />
            </div>
            <h1 className="text-2xl font-black text-white">Lucy Bingo</h1>
            <p className="text-muted-foreground text-sm mt-1">Admin Control Panel</p>
            <p className="text-[11px] text-white/30 mt-0.5 font-ethiopic">የቤት አስተዳደር ፓነል</p>
          </div>

          {/* Card */}
          <div className="bg-white/5 border border-white/10 rounded-2xl p-6 backdrop-blur-sm">
            <h2 className="text-lg font-bold text-white mb-5 flex items-center gap-2">
              <Lock className="w-4 h-4 text-primary" /> Secure Login
            </h2>

            <div className="space-y-3">
              <div>
                <label className="text-xs text-muted-foreground mb-1.5 block">Admin Username</label>
                <input
                  type="text"
                  value={user}
                  onChange={e => setUser(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && login()}
                  placeholder="Enter username"
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm placeholder:text-white/30 focus:outline-none focus:border-primary/50 focus:bg-white/8 transition"
                />
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1.5 block">Password</label>
                <div className="relative">
                  <input
                    type={showPass ? "text" : "password"}
                    value={pass}
                    onChange={e => setPass(e.target.value)}
                    onKeyDown={e => e.key === "Enter" && login()}
                    placeholder="Enter password"
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 pr-10 text-white text-sm placeholder:text-white/30 focus:outline-none focus:border-primary/50 focus:bg-white/8 transition"
                  />
                  <button
                    onClick={() => setShowPass(s => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white/70 transition"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>

            {loginErr && (
              <div className="mt-3 flex items-center gap-2 text-red-400 text-xs bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" /> {loginErr}
              </div>
            )}

            <button
              onClick={login}
              disabled={logging || !user || !pass}
              className="mt-5 w-full bg-primary text-black font-black py-3 rounded-xl disabled:opacity-50 hover:bg-primary/90 transition flex items-center justify-center gap-2"
            >
              {logging ? <div className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" /> : <Lock className="w-4 h-4" />}
              {logging ? "Authenticating…" : "Login to Dashboard"}
            </button>
          </div>

          <p className="text-center text-[11px] text-white/20 mt-6">
            Lucy Bingo Admin Panel · Restricted Access
          </p>
        </div>
      </div>
    );
  }

  // ── Dashboard ─────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-[hsl(220,25%,4%)] flex flex-col">

      {/* Toast */}
      {toastMsg && (
        <div className={`fixed top-4 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-xl shadow-2xl text-sm font-semibold flex items-center gap-2 transition-all ${
          toastMsg.ok
            ? "bg-green-500 text-white"
            : "bg-red-500 text-white"
        }`}>
          {toastMsg.ok ? <Check className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          {toastMsg.text}
        </div>
      )}

      {/* Balance Modal */}
      {balModal && (
        <div className="fixed inset-0 bg-black/70 z-40 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-[hsl(220,25%,9%)] border border-white/10 rounded-2xl p-6 w-full max-w-sm shadow-2xl">
            <h3 className="text-lg font-black text-white mb-1">Adjust Balance</h3>
            <p className="text-xs text-muted-foreground mb-4">
              @{balModal.user.username} · {balModal.wallet === "real" ? "Real" : "Bonus"} Wallet
              <span className="ml-2 font-bold text-primary">
                Current: {fmt(balModal.wallet === "real" ? balModal.user.real_balance : balModal.user.bonus_balance)} ETB
              </span>
            </p>
            <label className="text-xs text-muted-foreground mb-1.5 block">
              Amount (positive = credit, negative = deduct)
            </label>
            <input
              type="number"
              value={balDelta}
              onChange={e => setBalDelta(e.target.value)}
              placeholder="e.g. 50 or -20"
              className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm placeholder:text-white/30 focus:outline-none focus:border-primary/50 transition mb-4"
            />
            <div className="flex gap-2">
              <button
                onClick={() => { setBalModal(null); setBalDelta(""); }}
                className="flex-1 py-2.5 rounded-xl bg-white/10 text-white text-sm font-bold hover:bg-white/15 transition"
              >
                Cancel
              </button>
              <button
                onClick={handleBalanceAdjust}
                disabled={pendingAction !== null}
                className="flex-1 py-2.5 rounded-xl bg-primary text-black text-sm font-black hover:bg-primary/90 transition disabled:opacity-50"
              >
                {pendingAction !== null ? "Saving…" : "Apply"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="bg-[hsl(220,25%,7%)] border-b border-white/5 px-6 py-4 flex items-center justify-between sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center">
            <Shield className="w-4 h-4 text-primary" />
          </div>
          <div>
            <h1 className="text-base font-black text-white leading-tight">Lucy Bingo Admin</h1>
            <p className="text-[10px] text-muted-foreground">ሉሲ ቢንጎ አስተዳደር ፓነል</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => loadTab(tab)}
            disabled={loadingTab}
            className="p-2 rounded-lg bg-white/5 text-muted-foreground hover:text-white hover:bg-white/10 transition"
          >
            <RefreshCw className={`w-4 h-4 ${loadingTab ? "animate-spin" : ""}`} />
          </button>
          <button
            onClick={logout}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 transition text-xs font-bold"
          >
            <LogOut className="w-3.5 h-3.5" /> Logout
          </button>
        </div>
      </div>

      {/* Tab Bar */}
      <div className="bg-[hsl(220,25%,6%)] border-b border-white/5 px-4 flex gap-1 overflow-x-auto hide-scrollbar">
        {tabs.map(({ key, label, amharic, icon: Icon, badge }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`relative flex items-center gap-1.5 px-4 py-3 text-xs font-bold whitespace-nowrap border-b-2 transition-all ${
              tab === key
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-white"
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{label}</span>
            <span className="hidden sm:inline text-[10px] opacity-60 font-ethiopic">({amharic})</span>
            {badge !== undefined && badge > 0 && (
              <span className="ml-0.5 bg-red-500 text-white text-[9px] font-black w-4 h-4 rounded-full flex items-center justify-center">
                {badge > 9 ? "9+" : badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4 md:p-6">

        {/* ── Tab 1: Stats ─────────────────────────────────────────────────── */}
        {tab === "stats" && (
          <div className="max-w-3xl mx-auto space-y-4">

            {/* House Cut Hero */}
            <div className="bg-gradient-to-br from-primary/20 to-primary/5 border border-primary/30 rounded-2xl p-6 text-center">
              <p className="text-sm text-primary/70 font-bold mb-1">💰 House Cut Accumulator — የቤት ተቆራጭ ማጠራቀሚያ</p>
              <p className="text-5xl font-black text-primary mb-1">
                {stats ? `${fmt(stats.house_cut_total)}` : "—"}
              </p>
              <p className="text-lg text-primary/70">ETB Platform Profit</p>
            </div>

            {/* KPI Grid */}
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {[
                { icon: Users,      label: "Total Users",         value: stats?.total_users,            sub: "registered",     color: "text-blue-400" },
                { icon: TrendingUp, label: "Active Today",        value: stats?.active_users_today,     sub: "players",        color: "text-green-400" },
                { icon: Wallet,     label: "System Balance",      value: stats ? `${fmt(stats.total_system_balance)} ETB` : "—", sub: "real + bonus", color: "text-primary" },
                { icon: ArrowDownToLine, label: "Pending Deposits",    value: stats?.pending_deposits,  sub: "awaiting review", color: "text-yellow-400" },
                { icon: ArrowUpFromLine, label: "Pending Withdrawals", value: stats?.pending_withdrawals, sub: "awaiting payout", color: "text-orange-400" },
                { icon: Gamepad2,   label: "Rounds Today",        value: stats?.total_rounds_today,     sub: "games played",   color: "text-purple-400" },
              ].map(({ icon: Icon, label, value, sub, color }) => (
                <div key={label} className="bg-white/4 border border-white/8 rounded-xl p-4">
                  <div className="flex items-start justify-between mb-2">
                    <Icon className={`w-4 h-4 ${color}`} />
                  </div>
                  <p className={`text-2xl font-black ${color}`}>{value ?? "—"}</p>
                  <p className="text-[11px] text-white/60 mt-0.5">{label}</p>
                  <p className="text-[10px] text-white/30">{sub}</p>
                </div>
              ))}
            </div>

            {/* Balance breakdown */}
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-green-500/8 border border-green-500/20 rounded-xl p-4">
                <p className="text-xs text-green-400/70 mb-1">Real Wallet Total</p>
                <p className="text-2xl font-black text-green-400">{stats ? fmt(stats.total_real_balance) : "—"} <span className="text-sm font-normal">ETB</span></p>
              </div>
              <div className="bg-primary/8 border border-primary/20 rounded-xl p-4">
                <p className="text-xs text-primary/70 mb-1">Bonus Wallet Total</p>
                <p className="text-2xl font-black text-primary">{stats ? fmt(stats.total_bonus_balance) : "—"} <span className="text-sm font-normal">ETB</span></p>
              </div>
            </div>

            {loadingTab && (
              <p className="text-center text-xs text-muted-foreground animate-pulse py-2">Refreshing stats…</p>
            )}
          </div>
        )}

        {/* ── Tab 2: Deposits ───────────────────────────────────────────────── */}
        {tab === "deposits" && (
          <div className="max-w-2xl mx-auto space-y-3">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-sm font-bold text-white">
                Deposit Requests
                {pendingDeps > 0 && <span className="ml-2 text-yellow-400">({pendingDeps} pending)</span>}
              </h2>
            </div>

            {deposits.length === 0 && !loadingTab && (
              <div className="text-center text-muted-foreground py-16 text-sm">No deposit records yet.</div>
            )}

            {/* Pending first */}
            {[...deposits].sort((a, b) => (a.status === "pending" ? -1 : 1) - (b.status === "pending" ? -1 : 1)).map(d => (
              <div
                key={d.id}
                className={`bg-white/4 border rounded-xl overflow-hidden ${
                  d.status === "pending"  ? "border-yellow-500/40" :
                  d.status === "approved" ? "border-green-500/30"  : "border-red-500/30"
                }`}
              >
                <div
                  className="p-4 cursor-pointer"
                  onClick={() => setExpandedDep(expandedDep === d.id ? null : d.id)}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-white text-sm">@{d.username}</span>
                        {d.full_name && <span className="text-xs text-muted-foreground">{d.full_name}</span>}
                        <StatusBadge status={d.status} />
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        📱 {d.method.toUpperCase()} · {fmtDate(d.created_at)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xl font-black text-green-400">+{fmt(d.amount)}</span>
                      <span className="text-xs text-muted-foreground">ETB</span>
                      {expandedDep === d.id ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
                    </div>
                  </div>
                </div>

                {expandedDep === d.id && (
                  <div className="px-4 pb-4 border-t border-white/5 pt-3 space-y-3">
                    {d.sms_text && (
                      <div>
                        <p className="text-[10px] text-muted-foreground mb-1.5 uppercase tracking-wide">SMS Confirmation</p>
                        <div className="bg-black/40 border border-white/5 rounded-lg p-3 text-xs font-mono text-white/80 break-all leading-relaxed">
                          {d.sms_text}
                        </div>
                      </div>
                    )}

                    {d.status === "pending" && (
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={() => handleDeposit("approve", d.id)}
                          disabled={pendingAction === d.id}
                          className="flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-green-500/15 border border-green-500/30 text-green-400 text-sm font-bold hover:bg-green-500/25 transition disabled:opacity-50"
                        >
                          <Check className="w-4 h-4" /> Approve ✅
                        </button>
                        <button
                          onClick={() => handleDeposit("reject", d.id)}
                          disabled={pendingAction === d.id}
                          className="flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-red-500/15 border border-red-500/30 text-red-400 text-sm font-bold hover:bg-red-500/25 transition disabled:opacity-50"
                        >
                          <X className="w-4 h-4" /> Reject ❌
                        </button>
                      </div>
                    )}

                    {d.reviewed_at && (
                      <p className="text-[10px] text-muted-foreground">Reviewed: {fmtDate(d.reviewed_at)}</p>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* ── Tab 3: Withdrawals ────────────────────────────────────────────── */}
        {tab === "withdrawals" && (
          <div className="max-w-2xl mx-auto space-y-3">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-sm font-bold text-white">
                Withdrawal Requests
                {pendingWiths > 0 && <span className="ml-2 text-yellow-400">({pendingWiths} pending)</span>}
              </h2>
            </div>

            {withdrawals.length === 0 && !loadingTab && (
              <div className="text-center text-muted-foreground py-16 text-sm">No withdrawal records yet.</div>
            )}

            {[...withdrawals].sort((a, b) => (a.status === "pending" ? -1 : 1) - (b.status === "pending" ? -1 : 1)).map(w => (
              <div
                key={w.id}
                className={`bg-white/4 border rounded-xl p-4 ${
                  w.status === "pending"  ? "border-yellow-500/40" :
                  w.status === "approved" ? "border-green-500/30"  : "border-red-500/30"
                }`}
              >
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-white text-sm">@{w.username}</span>
                      {w.full_name && <span className="text-xs text-muted-foreground">{w.full_name}</span>}
                      <StatusBadge status={w.status} />
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      🕐 {fmtDate(w.created_at)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xl font-black text-red-400">-{fmt(w.amount)} ETB</p>
                  </div>
                </div>

                {/* User wallet snapshot */}
                <div className="flex gap-3 mb-3">
                  <div className="flex-1 bg-black/30 rounded-lg px-3 py-2 text-center">
                    <p className="text-[10px] text-muted-foreground">Real Bal</p>
                    <p className="text-sm font-bold text-green-400">{fmt(w.real_balance)}</p>
                  </div>
                  <div className="flex-1 bg-black/30 rounded-lg px-3 py-2 text-center">
                    <p className="text-[10px] text-muted-foreground">Bonus Bal</p>
                    <p className="text-sm font-bold text-primary">{fmt(w.bonus_balance)}</p>
                  </div>
                  <div className="flex-1 bg-black/30 rounded-lg px-3 py-2 text-center">
                    <p className="text-[10px] text-muted-foreground">Send To</p>
                    <p className="text-xs font-bold text-white truncate">{w.phone_number}</p>
                  </div>
                </div>

                {w.status === "pending" && (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => handleWithdrawal("approve", w.id)}
                      disabled={pendingAction === w.id}
                      className="flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-green-500/15 border border-green-500/30 text-green-400 text-sm font-bold hover:bg-green-500/25 transition disabled:opacity-50"
                    >
                      <Check className="w-4 h-4" /> Approve ✅
                    </button>
                    <button
                      onClick={() => handleWithdrawal("reject", w.id)}
                      disabled={pendingAction === w.id}
                      className="flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-red-500/15 border border-red-500/30 text-red-400 text-sm font-bold hover:bg-red-500/25 transition disabled:opacity-50"
                    >
                      <X className="w-4 h-4" /> Reject ❌
                    </button>
                  </div>
                )}

                {w.reviewed_at && (
                  <p className="text-[10px] text-muted-foreground mt-2">Reviewed: {fmtDate(w.reviewed_at)}</p>
                )}
              </div>
            ))}
          </div>
        )}

        {/* ── Tab 4: Users ──────────────────────────────────────────────────── */}
        {tab === "users" && (
          <div className="max-w-4xl mx-auto space-y-3">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input
                type="text"
                value={userSearch}
                onChange={e => setUserSearch(e.target.value)}
                placeholder="Search by username, name, or Telegram ID…"
                className="w-full bg-white/5 border border-white/10 rounded-xl pl-10 pr-4 py-2.5 text-white text-sm placeholder:text-white/30 focus:outline-none focus:border-primary/50 transition"
              />
              {userSearch && (
                <button onClick={() => setUserSearch("")} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-white/40 hover:text-white/70">
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <p className="text-xs text-muted-foreground">
              Showing {filteredUsers.length} of {users.length} users
            </p>

            {filteredUsers.length === 0 && !loadingTab && (
              <div className="text-center text-muted-foreground py-16 text-sm">No users found.</div>
            )}

            {/* User Cards */}
            <div className="space-y-2">
              {filteredUsers.map(u => (
                <div
                  key={u.id}
                  className={`bg-white/4 border rounded-xl p-4 ${u.is_banned ? "border-red-500/30 bg-red-500/4" : "border-white/8"}`}
                >
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    {/* Left: User info */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <span className="font-bold text-white text-sm">@{u.username}</span>
                        {u.full_name && <span className="text-xs text-muted-foreground">{u.full_name}</span>}
                        {u.is_premium && (
                          <span className="text-[9px] bg-primary/20 text-primary border border-primary/30 px-1.5 py-0.5 rounded-full font-bold">PREMIUM</span>
                        )}
                        {u.is_banned && (
                          <span className="text-[9px] bg-red-500/20 text-red-400 border border-red-500/30 px-1.5 py-0.5 rounded-full font-bold">BANNED</span>
                        )}
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-0.5 text-[11px]">
                        <span className="text-muted-foreground">ID: <span className="text-white/70 font-mono">{u.telegram_id}</span></span>
                        <span className="text-muted-foreground">Joined: <span className="text-white/70">{fmtDate(u.created_at)}</span></span>
                        <span className="text-muted-foreground">Last Active: <span className="text-white/70">{fmtDate(u.last_active)}</span></span>
                        <span className="text-muted-foreground">Refs: <span className="text-white/70">{u.referral_count}</span></span>
                        <span className="text-muted-foreground">Ref Earned: <span className="text-primary font-bold">{fmt(u.total_referral_earned)} ETB</span></span>
                        <span className="text-muted-foreground">Lifetime Dep: <span className="text-green-400 font-bold">{fmt(u.lifetime_deposit)} ETB</span></span>
                      </div>
                    </div>

                    {/* Right: Balances */}
                    <div className="flex flex-col items-end gap-2 shrink-0">
                      <div className="flex gap-2 text-right">
                        <div>
                          <p className="text-[10px] text-muted-foreground">Real</p>
                          <p className="text-sm font-black text-green-400">{fmt(u.real_balance)}</p>
                        </div>
                        <div>
                          <p className="text-[10px] text-muted-foreground">Bonus</p>
                          <p className="text-sm font-black text-primary">{fmt(u.bonus_balance)}</p>
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex gap-1.5">
                        <button
                          onClick={() => setBalModal({ user: u, wallet: "bonus" })}
                          title="Adjust Bonus Wallet"
                          className="p-1.5 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 transition"
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setBalModal({ user: u, wallet: "real" })}
                          title="Adjust Real Wallet"
                          className="p-1.5 rounded-lg bg-green-500/10 text-green-400 hover:bg-green-500/20 transition"
                        >
                          <Wallet className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleBan(u)}
                          disabled={pendingAction === u.id}
                          title={u.is_banned ? "Unban User" : "Ban User"}
                          className={`p-1.5 rounded-lg transition disabled:opacity-50 ${
                            u.is_banned
                              ? "bg-green-500/10 text-green-400 hover:bg-green-500/20"
                              : "bg-red-500/10 text-red-400 hover:bg-red-500/20"
                          }`}
                        >
                          {u.is_banned ? <UserCheck className="w-3.5 h-3.5" /> : <Ban className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── Tab 5: Games ──────────────────────────────────────────────────── */}
        {tab === "games" && (
          <div className="max-w-3xl mx-auto space-y-3">
            {/* Summary bar */}
            <div className="grid grid-cols-3 gap-3 mb-2">
              <div className="bg-primary/8 border border-primary/20 rounded-xl p-3 text-center">
                <p className="text-[10px] text-muted-foreground">Total House Cut</p>
                <p className="text-lg font-black text-primary">{fmt(totalHouseCut)} ETB</p>
              </div>
              <div className="bg-white/4 border border-white/8 rounded-xl p-3 text-center">
                <p className="text-[10px] text-muted-foreground">Total Games</p>
                <p className="text-lg font-black text-white">{games.length}</p>
              </div>
              <div className="bg-white/4 border border-white/8 rounded-xl p-3 text-center">
                <p className="text-[10px] text-muted-foreground">Total Paid Out</p>
                <p className="text-lg font-black text-green-400">
                  {fmt(games.reduce((s, g) => s + (g.prize ?? 0), 0))} ETB
                </p>
              </div>
            </div>

            {games.length === 0 && !loadingTab && (
              <div className="text-center text-muted-foreground py-16 text-sm">No finished games yet.</div>
            )}

            {games.map(g => (
              <div key={g.id} className="bg-white/4 border border-white/8 rounded-xl p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 mb-2 flex-wrap">
                      <span className={`text-xs font-black px-2 py-0.5 rounded-lg ${
                        g.bet_amount === 10  ? "bg-blue-500/20 text-blue-400" :
                        g.bet_amount === 20  ? "bg-green-500/20 text-green-400" :
                        g.bet_amount === 30  ? "bg-orange-500/20 text-orange-400" :
                        "bg-primary/20 text-primary"
                      }`}>
                        {g.bet_amount} ETB Table
                      </span>
                      <span className="text-xs text-muted-foreground">
                        <Users className="inline w-3 h-3 mr-0.5" />{g.player_count} players
                      </span>
                      <span className="text-xs font-mono text-white/30">#{g.round_id.slice(0, 12)}</span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                      <div className="bg-black/30 rounded-lg px-2 py-1.5">
                        <p className="text-[10px] text-muted-foreground">Pot (Derash)</p>
                        <p className="text-sm font-bold text-white">{fmt(g.pot)} ETB</p>
                      </div>
                      <div className="bg-black/30 rounded-lg px-2 py-1.5">
                        <p className="text-[10px] text-muted-foreground">House Cut (15%)</p>
                        <p className="text-sm font-bold text-primary">{fmt(g.house_cut)} ETB</p>
                      </div>
                      <div className="bg-black/30 rounded-lg px-2 py-1.5">
                        <p className="text-[10px] text-muted-foreground">Prize Paid</p>
                        <p className="text-sm font-bold text-green-400">{fmt(g.prize ?? 0)} ETB</p>
                      </div>
                      <div className="bg-black/30 rounded-lg px-2 py-1.5">
                        <p className="text-[10px] text-muted-foreground">Balls Called</p>
                        <p className="text-sm font-bold text-white">{g.balls_called}</p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between mt-3 pt-3 border-t border-white/5">
                  <div className="flex items-center gap-2">
                    <Trophy className="w-4 h-4 text-yellow-400" />
                    <span className="text-sm font-bold text-white">
                      {g.winner_username ? `@${g.winner_username}` : "No winner"}
                    </span>
                  </div>
                  <p className="text-[10px] text-muted-foreground">{fmtDate(g.finished_at)}</p>
                </div>
              </div>
            ))}
          </div>
        )}

        {loadingTab && (
          <div className="flex items-center justify-center py-12">
            <div className="w-8 h-8 border-2 border-white/10 border-t-primary rounded-full animate-spin" />
          </div>
        )}
      </div>
    </div>
  );
}
