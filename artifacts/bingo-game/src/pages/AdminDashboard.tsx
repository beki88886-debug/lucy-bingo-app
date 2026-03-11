import { useState } from "react";
import { 
  useAdminCallNumber, 
  useAdminReset, 
  useAdminGetUsers, 
  useGetWithdrawRequests,
  useApproveDeposit,
  useApproveWithdraw,
  useGetCalledNumbers
} from "@workspace/api-client-react";
import { GameButton } from "@/components/GameButton";
import { formatCurrency } from "@/lib/utils";
import { Users, Banknote, RefreshCcw, Dice5, CheckCircle2, ShieldAlert } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function AdminDashboard() {
  const [password, setPassword] = useState("");
  const [isAuth, setIsAuth] = useState(false);
  const [activeTab, setActiveTab] = useState<"game" | "users" | "withdraws">("game");
  const { toast } = useToast();

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (password === "admin123") {
      setIsAuth(true);
    } else {
      toast({ title: "Access Denied", variant: "destructive" });
    }
  };

  // Queries
  const { data: usersData, refetch: refetchUsers } = useAdminGetUsers({ query: { enabled: isAuth, refetchInterval: 5000 } });
  const { data: withdrawData, refetch: refetchWithdraws } = useGetWithdrawRequests({ query: { enabled: isAuth, refetchInterval: 5000 } });
  const { data: calledData, refetch: refetchCalled } = useGetCalledNumbers({ query: { enabled: isAuth, refetchInterval: 2000 } });

  // Mutations
  const callMutation = useAdminCallNumber();
  const resetMutation = useAdminReset();
  const approveDepositMutation = useApproveDeposit();
  const approveWithdrawMutation = useApproveWithdraw();

  const handleCallNumber = async () => {
    try {
      const res = await callMutation.mutateAsync();
      toast({ title: "Number Called", description: res.status === "finished" ? res.message : `Called: ${res.new_number}` });
      refetchCalled();
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    }
  };

  const handleReset = async () => {
    if (!confirm("Are you sure you want to reset the game? All called numbers will be cleared.")) return;
    try {
      await resetMutation.mutateAsync();
      toast({ title: "Game Reset Successfully" });
      refetchCalled();
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    }
  };

  const handleApproveDeposit = async (userId: string) => {
    try {
      await approveDepositMutation.mutateAsync({ data: { user_id: userId } });
      toast({ title: "Deposit Approved", description: `Added 100 ETB to ${userId}` });
      refetchUsers();
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    }
  };

  const handleApproveWithdraw = async (reqId: number) => {
    try {
      await approveWithdrawMutation.mutateAsync({ data: { request_id: reqId } });
      toast({ title: "Withdrawal Approved" });
      refetchWithdraws();
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    }
  };

  if (!isAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="glass-panel p-8 rounded-3xl w-full max-w-sm">
          <div className="flex justify-center mb-6">
            <div className="bg-destructive/20 p-4 rounded-full">
               <ShieldAlert className="w-10 h-10 text-destructive" />
            </div>
          </div>
          <h1 className="text-2xl font-bold text-center mb-6">Admin Access</h1>
          <form onSubmit={handleLogin} className="space-y-4">
            <input
              type="password"
              placeholder="Admin Password..."
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-primary outline-none"
            />
            <GameButton type="submit" className="w-full">Login</GameButton>
          </form>
        </div>
      </div>
    );
  }

  const calledNums = calledData?.called_numbers || [];

  return (
    <div className="min-h-screen p-4 sm:p-8">
      <div className="max-w-6xl mx-auto space-y-8">
        
        {/* Header */}
        <header className="flex flex-col sm:flex-row justify-between items-center gap-4 bg-card p-6 rounded-2xl border border-border shadow-xl">
          <div>
            <h1 className="text-3xl font-display text-primary font-bold">Admin Control Panel</h1>
            <p className="text-muted-foreground">Manage game, users, and transactions</p>
          </div>
          <div className="flex bg-black/20 p-1 rounded-lg">
            <button 
              onClick={() => setActiveTab("game")}
              className={`px-4 py-2 rounded-md font-medium flex items-center gap-2 transition-colors ${activeTab === 'game' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-white'}`}
            >
              <Dice5 className="w-4 h-4" /> Game
            </button>
            <button 
              onClick={() => setActiveTab("users")}
              className={`px-4 py-2 rounded-md font-medium flex items-center gap-2 transition-colors ${activeTab === 'users' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-white'}`}
            >
              <Users className="w-4 h-4" /> Users
            </button>
            <button 
              onClick={() => setActiveTab("withdraws")}
              className={`px-4 py-2 rounded-md font-medium flex items-center gap-2 transition-colors ${activeTab === 'withdraws' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-white'}`}
            >
              <Banknote className="w-4 h-4" /> Withdrawals
            </button>
          </div>
        </header>

        {/* Tab Content */}
        {activeTab === "game" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-1 space-y-6">
              <div className="bg-card p-6 rounded-2xl border border-border">
                <h2 className="text-xl font-bold mb-6">Game Actions</h2>
                <GameButton 
                  size="xl" 
                  className="w-full mb-4" 
                  onClick={handleCallNumber}
                  isLoading={callMutation.isPending}
                >
                  CALL NEXT NUMBER
                </GameButton>
                <GameButton 
                  variant="destructive" 
                  className="w-full" 
                  onClick={handleReset}
                  isLoading={resetMutation.isPending}
                >
                  <RefreshCcw className="w-4 h-4 mr-2" /> Reset Game
                </GameButton>
              </div>
            </div>

            <div className="lg:col-span-2">
              <div className="bg-card p-6 rounded-2xl border border-border">
                <h2 className="text-xl font-bold mb-6 flex justify-between">
                  Master Board <span className="text-primary">{calledNums.length} / 70</span>
                </h2>
                <div className="grid grid-cols-10 gap-2 sm:gap-3">
                  {Array.from({ length: 70 }).map((_, i) => {
                    const num = i + 1;
                    const isCalled = calledNums.includes(num);
                    return (
                      <div 
                        key={num}
                        className={`aspect-square flex items-center justify-center rounded-lg font-bold text-sm sm:text-lg transition-all ${isCalled ? 'bg-primary text-primary-foreground shadow-[0_0_15px_rgba(255,183,3,0.5)] scale-110 z-10' : 'bg-black/20 text-white/40'}`}
                      >
                        {num}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === "users" && (
          <div className="bg-card rounded-2xl border border-border overflow-hidden">
            <div className="p-6 border-b border-border flex justify-between items-center">
              <h2 className="text-xl font-bold">Registered Users</h2>
              <GameButton size="sm" variant="secondary" onClick={() => refetchUsers()}>Refresh</GameButton>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-black/20">
                  <tr>
                    <th className="p-4 font-medium text-muted-foreground">ID</th>
                    <th className="p-4 font-medium text-muted-foreground">Username</th>
                    <th className="p-4 font-medium text-muted-foreground">Balance</th>
                    <th className="p-4 font-medium text-muted-foreground">Status</th>
                    <th className="p-4 font-medium text-muted-foreground text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {usersData?.users.length === 0 && (
                    <tr><td colSpan={5} className="p-8 text-center text-muted-foreground">No users found.</td></tr>
                  )}
                  {usersData?.users.map(u => (
                    <tr key={u.user_id} className="hover:bg-white/5 transition-colors">
                      <td className="p-4 font-mono">{u.user_id}</td>
                      <td className="p-4">{u.username}</td>
                      <td className="p-4 font-medium text-primary">{formatCurrency(u.balance)} <span className="text-xs text-white/40">(+{u.bonus} bonus)</span></td>
                      <td className="p-4">
                        {u.has_deposited ? (
                          <span className="inline-flex items-center gap-1 text-green-400 text-sm"><CheckCircle2 className="w-4 h-4"/> Deposited</span>
                        ) : (
                          <span className="text-yellow-400 text-sm">Pending</span>
                        )}
                      </td>
                      <td className="p-4 text-right">
                        <GameButton 
                          size="sm" 
                          variant="accent" 
                          onClick={() => handleApproveDeposit(u.user_id)}
                          isLoading={approveDepositMutation.isPending}
                        >
                          Approve 100 ETB
                        </GameButton>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === "withdraws" && (
          <div className="bg-card rounded-2xl border border-border overflow-hidden">
            <div className="p-6 border-b border-border flex justify-between items-center">
              <h2 className="text-xl font-bold">Withdrawal Requests</h2>
              <GameButton size="sm" variant="secondary" onClick={() => refetchWithdraws()}>Refresh</GameButton>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-black/20">
                  <tr>
                    <th className="p-4 font-medium text-muted-foreground">Date</th>
                    <th className="p-4 font-medium text-muted-foreground">User</th>
                    <th className="p-4 font-medium text-muted-foreground">Amount</th>
                    <th className="p-4 font-medium text-muted-foreground">Status</th>
                    <th className="p-4 font-medium text-muted-foreground text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {(!withdrawData?.requests || withdrawData.requests.length === 0) && (
                    <tr><td colSpan={5} className="p-8 text-center text-muted-foreground">No pending requests.</td></tr>
                  )}
                  {withdrawData?.requests?.map(r => (
                    <tr key={r.id} className="hover:bg-white/5 transition-colors">
                      <td className="p-4 text-sm text-muted-foreground">{new Date(r.created_at).toLocaleString()}</td>
                      <td className="p-4">
                        <div className="font-medium">{r.username}</div>
                        <div className="text-xs text-muted-foreground font-mono">{r.user_id}</div>
                      </td>
                      <td className="p-4 font-bold text-white">{formatCurrency(r.amount)}</td>
                      <td className="p-4">
                        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-yellow-500/20 text-yellow-500">
                          {r.status}
                        </span>
                      </td>
                      <td className="p-4 text-right">
                        <GameButton 
                          size="sm" 
                          variant="primary"
                          onClick={() => handleApproveWithdraw(r.id)}
                          isLoading={approveWithdrawMutation.isPending}
                        >
                          Approve
                        </GameButton>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
