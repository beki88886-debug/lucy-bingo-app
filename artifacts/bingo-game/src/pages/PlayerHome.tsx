import { useState, useEffect } from "react";
import { 
  useJoinUser, 
  useGetUserCard, 
  useGetCalledNumbers, 
  useCheckWin, 
  useWithdrawRequest, 
  useBuyCard 
} from "@workspace/api-client-react";
import { useConfetti } from "@/hooks/use-confetti";
import { GameButton } from "@/components/GameButton";
import { BingoGrid } from "@/components/BingoGrid";
import { Ball } from "@/components/Ball";
import { formatCurrency } from "@/lib/utils";
import { User, Wallet, Trophy, LogOut, Loader2, Info } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function PlayerHome() {
  const [userId, setUserId] = useState(() => localStorage.getItem("bingo_user_id") || "");
  const [username, setUsername] = useState("");
  const [isJoined, setIsJoined] = useState(!!userId);
  const [showWithdrawModal, setShowWithdrawModal] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState("");

  const { toast } = useToast();
  const { triggerWin } = useConfetti();

  // Mutations
  const joinMutation = useJoinUser();
  const checkWinMutation = useCheckWin();
  const withdrawMutation = useWithdrawRequest();
  const buyCardMutation = useBuyCard();

  // Queries
  const { data: calledData, refetch: refetchCalled } = useGetCalledNumbers({
    query: { refetchInterval: 3000, enabled: isJoined }
  });
  
  const { data: cardData, refetch: refetchCard, isLoading: isLoadingCard } = useGetUserCard(
    { user_id: userId },
    { query: { enabled: isJoined && !!userId, retry: false } }
  );

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId.trim()) return;
    
    try {
      await joinMutation.mutateAsync({ data: { user_id: userId, username: username || "ተጫዋች" } });
      localStorage.setItem("bingo_user_id", userId);
      setIsJoined(true);
      toast({ title: "Welcome! እንኳን በደህና መጡ!" });
    } catch (err: any) {
      toast({ title: "Error joining", description: err.message, variant: "destructive" });
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("bingo_user_id");
    setUserId("");
    setUsername("");
    setIsJoined(false);
  };

  const handleCheckWin = async () => {
    if (!cardData?.id) return;
    try {
      const res = await checkWinMutation.mutateAsync({ data: { user_id: userId, card_id: cardData.id } });
      if (res.won) {
        triggerWin();
        toast({ 
          title: "🎉 BINGO! አሸናፊ! 🎉", 
          description: res.message, 
          className: "bg-green-500 text-white border-none" 
        });
      } else {
        toast({ title: "Not yet!", description: res.message, variant: "destructive" });
      }
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  const handleBuyCard = async () => {
    try {
      await buyCardMutation.mutateAsync({ data: { user_id: userId, card_id: Math.floor(Math.random() * 200) + 1 } });
      toast({ title: "Card Purchased!", description: "10 ETB deducted." });
      refetchCard();
    } catch (err: any) {
      toast({ title: "Purchase Failed", description: err.message, variant: "destructive" });
    }
  };

  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await withdrawMutation.mutateAsync({ 
        data: { user_id: userId, amount: Number(withdrawAmount) || 0 } 
      });
      toast({ 
        title: res.status === "denied" ? "Denied" : "Success", 
        description: res.message,
        variant: res.status === "denied" ? "destructive" : "default"
      });
      setShowWithdrawModal(false);
    } catch (err: any) {
      toast({ title: "Withdraw Error", description: err.message, variant: "destructive" });
    }
  };

  if (!isJoined) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 relative">
        <img src={`${import.meta.env.BASE_URL}images/hero-bg.png`} alt="" className="absolute inset-0 w-full h-full object-cover opacity-50 pointer-events-none" />
        
        <div className="glass-panel p-8 sm:p-12 rounded-3xl w-full max-w-md relative z-10">
          <div className="text-center mb-8">
            <h1 className="text-5xl font-display text-primary text-glow mb-2">BINGO</h1>
            <p className="text-secondary-foreground/80">የኢትዮጵያ ቢንጎ ጨዋታ</p>
          </div>

          <form onSubmit={handleJoin} className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-white mb-2">User ID / ስልክ ቁጥር</label>
              <input
                required
                type="text"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-white/40 focus:ring-2 focus:ring-primary outline-none"
                placeholder="Enter unique ID..."
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-white mb-2">Username / ስም (Optional)</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-white/40 focus:ring-2 focus:ring-primary outline-none"
                placeholder="Nickname..."
              />
            </div>

            <GameButton 
              type="submit" 
              size="lg" 
              className="w-full"
              isLoading={joinMutation.isPending}
            >
              Play Now / ግባ
            </GameButton>
          </form>
        </div>
      </div>
    );
  }

  const calledNumbers = calledData?.called_numbers || [];
  const lastCalled = calledData?.last_called;

  return (
    <div className="min-h-screen pb-24">
      {/* Top Navigation */}
      <header className="glass-panel sticky top-0 z-50 px-4 py-4 mb-6 flex justify-between items-center rounded-b-2xl">
        <div className="flex items-center gap-2">
          <Trophy className="text-primary w-6 h-6" />
          <span className="font-display font-bold text-xl tracking-wider">BINGO</span>
        </div>
        <div className="flex items-center gap-4">
          <GameButton variant="secondary" size="sm" onClick={() => setShowWithdrawModal(true)}>
            <Wallet className="w-4 h-4 mr-2" />
            Withdraw
          </GameButton>
          <button onClick={handleLogout} className="text-white/60 hover:text-white transition-colors">
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Column - Game Info & Numbers */}
        <div className="lg:col-span-4 space-y-6">
          <div className="glass-panel p-6 rounded-2xl flex flex-col items-center">
            <h2 className="text-sm uppercase tracking-widest text-white/60 mb-2">Last Called</h2>
            {lastCalled ? (
               <Ball number={lastCalled} size="xl" isNew key={lastCalled} />
            ) : (
               <div className="w-24 h-24 rounded-full border-4 border-dashed border-white/20 flex items-center justify-center text-white/20 font-display text-xl">--</div>
            )}
          </div>

          <div className="glass-panel p-6 rounded-2xl">
            <h3 className="text-sm uppercase tracking-widest text-white/60 mb-4 flex justify-between">
              <span>History</span>
              <span>{calledNumbers.length}/70</span>
            </h3>
            <div className="flex flex-wrap gap-2 max-h-[200px] overflow-y-auto pr-2">
              {calledNumbers.map((num) => (
                <Ball key={num} number={num} size="sm" />
              )).reverse()}
            </div>
          </div>
        </div>

        {/* Right Column - Bingo Card */}
        <div className="lg:col-span-8 flex flex-col items-center">
          
          <div className="flex gap-4 mb-6 w-full max-w-md justify-between items-center">
             <div className="flex items-center gap-2 bg-white/10 px-4 py-2 rounded-full border border-white/10">
               <User className="w-4 h-4 text-primary" />
               <span className="font-mono">{userId}</span>
             </div>
             <GameButton variant="glass" size="sm" onClick={handleBuyCard} isLoading={buyCardMutation.isPending}>
                Buy Card (10 ETB)
             </GameButton>
          </div>

          {isLoadingCard ? (
             <div className="py-20 flex flex-col items-center gap-4 text-white/60">
               <Loader2 className="w-10 h-10 animate-spin" />
               <p>Loading Card...</p>
             </div>
          ) : cardData ? (
            <>
              <BingoGrid card={cardData} calledNumbers={calledNumbers} />
              
              <div className="mt-8 w-full max-w-md">
                <GameButton 
                  size="xl" 
                  variant="accent" 
                  className="w-full shadow-2xl" 
                  onClick={handleCheckWin}
                  isLoading={checkWinMutation.isPending}
                >
                  BINGO! Check Win
                </GameButton>
              </div>
            </>
          ) : (
            <div className="glass-panel p-8 rounded-2xl text-center">
              <Info className="w-12 h-12 text-primary mx-auto mb-4" />
              <h3 className="text-xl font-bold mb-2">No Card Found</h3>
              <p className="text-white/60 mb-6">You need to purchase a card to play.</p>
              <GameButton onClick={handleBuyCard}>Buy New Card</GameButton>
            </div>
          )}
        </div>
      </main>

      {/* Withdraw Modal */}
      {showWithdrawModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="glass-panel p-6 sm:p-8 rounded-3xl w-full max-w-sm">
            <h2 className="text-2xl font-bold mb-2">Withdraw Funds</h2>
            <p className="text-sm text-white/60 mb-6">Withdrawal requires a minimum deposit history.</p>
            
            <form onSubmit={handleWithdraw} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-white/80 mb-2">Amount (ETB)</label>
                <input
                  required
                  type="number"
                  min="1"
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                  className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-primary outline-none"
                  placeholder="Enter amount..."
                />
              </div>
              <div className="flex gap-3 pt-4">
                <GameButton type="button" variant="glass" className="flex-1" onClick={() => setShowWithdrawModal(false)}>
                  Cancel
                </GameButton>
                <GameButton type="submit" variant="primary" className="flex-1" isLoading={withdrawMutation.isPending}>
                  Request
                </GameButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
