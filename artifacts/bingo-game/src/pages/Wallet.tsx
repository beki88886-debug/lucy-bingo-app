import { useState } from "react";
import { useGetMe, useGetTransactions, useSubmitDeposit, useSubmitWithdrawal } from "@workspace/api-client-react";
import { useStore } from "@/store";
import { Wallet as WalletIcon, ArrowDownToLine, ArrowUpFromLine, Clock, CheckCircle2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export default function Wallet() {
  const telegramId = useStore(s => s.telegramId);
  const headers = { "x-user-id": telegramId || "" };

  const { data: user, refetch: refetchUser } = useGetMe({ request: { headers }, query: { enabled: !!telegramId } });
  const { data: txData, refetch: refetchTx } = useGetTransactions({ request: { headers }, query: { enabled: !!telegramId } });

  const depositMutation = useSubmitDeposit({ request: { headers } });
  const withdrawMutation = useSubmitWithdrawal({ request: { headers } });

  const [activeTab, setActiveTab] = useState<'deposit' | 'withdraw'>('deposit');
  
  // Deposit Form
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<'telebirr' | 'cbe'>('telebirr');
  const [smsText, setSmsText] = useState("");

  // Withdraw Form
  const [withdrawPhone, setWithdrawPhone] = useState("");

  const handleDeposit = async () => {
    if (!amount || !smsText) return toast.error("Please fill all fields");
    try {
      await depositMutation.mutateAsync({ 
        data: { amount: Number(amount), method, sms_text: smsText } 
      });
      toast.success("Deposit submitted for review! (የክፍያ ጥያቄ ተልኳል)");
      setAmount("");
      setSmsText("");
      refetchTx();
    } catch (err: any) {
      toast.error(err.message || "Failed to submit deposit");
    }
  };

  const handleWithdraw = async () => {
    if (!amount || !withdrawPhone) return toast.error("Please fill all fields");
    if (Number(amount) < 100) return toast.error("Minimum withdrawal is 100 ETB");
    
    try {
      await withdrawMutation.mutateAsync({ 
        data: { amount: Number(amount), phone_number: withdrawPhone } 
      });
      toast.success("Withdrawal submitted! (የገንዘብ ማውጣት ጥያቄ ተልኳል)");
      setAmount("");
      setWithdrawPhone("");
      refetchUser();
      refetchTx();
    } catch (err: any) {
      toast.error(err.message || "Failed to submit withdrawal");
    }
  };

  return (
    <div className="flex-1 p-4 pt-8 flex flex-col gap-6 max-w-md mx-auto w-full">
      <h1 className="text-2xl font-display font-black text-white flex items-center gap-2">
        <WalletIcon className="text-primary" /> Wallet <span className="text-sm font-normal text-muted-foreground">(ዋሌት)</span>
      </h1>

      {/* Balance Cards */}
      <div className="grid grid-cols-2 gap-4">
        <div className="glass-panel p-4 rounded-2xl border-primary/20 relative overflow-hidden">
          <div className="absolute -right-4 -top-4 w-16 h-16 bg-primary/20 blur-2xl rounded-full" />
          <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Real Wallet</p>
          <p className="text-2xl font-black text-white">{user?.real_balance.toFixed(2)} <span className="text-xs font-normal">ETB</span></p>
        </div>
        <div className="glass-panel p-4 rounded-2xl relative overflow-hidden">
          <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Bonus Wallet</p>
          <p className="text-2xl font-black text-primary">{user?.bonus_balance.toFixed(2)} <span className="text-xs font-normal text-white">ETB</span></p>
        </div>
      </div>

      {/* Actions */}
      <div className="glass-panel rounded-2xl p-2 flex gap-2">
        <button 
          onClick={() => setActiveTab('deposit')}
          className={`flex-1 py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'deposit' ? 'bg-primary text-black' : 'text-white hover:bg-white/5'}`}
        >
          Deposit (ገቢ አድርግ)
        </button>
        <button 
          onClick={() => setActiveTab('withdraw')}
          className={`flex-1 py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'withdraw' ? 'bg-white/20 text-white' : 'text-white hover:bg-white/5'}`}
        >
          Withdraw (ወጪ አድርግ)
        </button>
      </div>

      {/* Form Area */}
      <div className="glass-panel p-5 rounded-2xl flex flex-col gap-4">
        {activeTab === 'deposit' ? (
          <>
            <div className="p-3 bg-primary/10 border border-primary/20 rounded-xl text-sm text-primary mb-2">
              <p className="font-bold mb-1">Deposit Accounts:</p>
              <p>Telebirr: <strong>0921227131</strong> (Bereket)</p>
              <p>CBE: <strong>1000215885724</strong> (Bereket)</p>
            </div>
            
            <div className="flex gap-2">
              {(['telebirr', 'cbe'] as const).map(m => (
                <button 
                  key={m} onClick={() => setMethod(m)}
                  className={`flex-1 py-2 rounded-lg border text-sm font-medium uppercase ${method === m ? 'border-primary bg-primary/10 text-primary' : 'border-white/10 text-muted-foreground'}`}
                >
                  {m}
                </button>
              ))}
            </div>

            <input 
              type="number" placeholder="Amount (ETB)" value={amount} onChange={e => setAmount(e.target.value)}
              className="w-full bg-background border border-white/10 rounded-xl px-4 py-3 text-white focus:border-primary outline-none transition-colors"
            />
            
            <textarea 
              placeholder="Paste SMS confirmation text here... (ኤስኤምኤስ ጽሑፍ ያስገቡ)" value={smsText} onChange={e => setSmsText(e.target.value)}
              className="w-full bg-background border border-white/10 rounded-xl px-4 py-3 text-white focus:border-primary outline-none transition-colors h-24 resize-none"
            />

            <Button onClick={handleDeposit} disabled={depositMutation.isPending} className="w-full h-12 bg-primary text-black font-bold text-lg rounded-xl hover:bg-primary/90">
              Submit Deposit
            </Button>
          </>
        ) : (
          <>
            <div className="p-3 bg-white/5 rounded-xl text-sm text-muted-foreground mb-2">
              Minimum withdrawal: 100 ETB. Must have deposited at least 50 ETB lifetime.
            </div>

            <input 
              type="number" placeholder="Amount (ETB)" value={amount} onChange={e => setAmount(e.target.value)}
              className="w-full bg-background border border-white/10 rounded-xl px-4 py-3 text-white focus:border-primary outline-none transition-colors"
            />
            
            <input 
              type="text" placeholder="Phone Number (ስልክ ቁጥር)" value={withdrawPhone} onChange={e => setWithdrawPhone(e.target.value)}
              className="w-full bg-background border border-white/10 rounded-xl px-4 py-3 text-white focus:border-primary outline-none transition-colors"
            />

            <Button onClick={handleWithdraw} disabled={withdrawMutation.isPending} className="w-full h-12 bg-white/20 text-white font-bold text-lg rounded-xl hover:bg-white/30">
              Request Withdrawal
            </Button>
          </>
        )}
      </div>

      {/* History */}
      <div className="flex flex-col gap-3 pb-8">
        <h3 className="font-bold text-white text-lg">Recent Transactions</h3>
        {txData?.transactions.map(tx => (
          <div key={tx.id} className="glass-panel p-3 rounded-xl flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-full flex items-center justify-center ${tx.type === 'deposit' ? 'bg-green-500/20 text-green-500' : tx.type === 'withdrawal' ? 'bg-destructive/20 text-destructive' : 'bg-primary/20 text-primary'}`}>
                {tx.type === 'deposit' ? <ArrowDownToLine className="w-5 h-5" /> : tx.type === 'withdrawal' ? <ArrowUpFromLine className="w-5 h-5" /> : <WalletIcon className="w-5 h-5" />}
              </div>
              <div>
                <p className="text-sm font-bold text-white capitalize">{tx.type}</p>
                <p className="text-[10px] text-muted-foreground">{new Date(tx.created_at).toLocaleDateString()}</p>
              </div>
            </div>
            <div className="text-right">
              <p className={`font-bold ${tx.type === 'deposit' || tx.type === 'prize' ? 'text-green-400' : 'text-white'}`}>
                {tx.type === 'withdrawal' || tx.type === 'bet' ? '-' : '+'}{tx.amount.toFixed(2)}
              </p>
              <div className="flex items-center justify-end gap-1 text-[10px] mt-0.5">
                {tx.status === 'pending' && <Clock className="w-3 h-3 text-yellow-500" />}
                {tx.status === 'completed' || tx.status === 'approved' && <CheckCircle2 className="w-3 h-3 text-green-500" />}
                {tx.status === 'rejected' && <XCircle className="w-3 h-3 text-destructive" />}
                <span className="text-muted-foreground capitalize">{tx.status}</span>
              </div>
            </div>
          </div>
        ))}
        {txData?.transactions.length === 0 && (
          <div className="text-center text-muted-foreground text-sm py-8">No transactions yet.</div>
        )}
      </div>

    </div>
  );
}
