import { useGetReferralInfo } from "@workspace/api-client-react";
import { useStore } from "@/store";
import { Gift, Copy, Users, Star } from "lucide-react";
import { toast } from "sonner";

export default function Referral() {
  const { telegramId, isRegistered } = useStore();
  const headers = { "x-user-id": telegramId || "" };

  const { data } = useGetReferralInfo({ request: { headers }, query: { enabled: isRegistered } });

  const copyLink = () => {
    if (data?.referral_link) {
      navigator.clipboard.writeText(data.referral_link);
      toast.success("Referral link copied! (ሊንክ ተቀድቷል)");
    }
  };

  return (
    <div className="flex-1 p-4 pt-6 flex flex-col gap-5 pb-28">
      <h1 className="text-2xl font-black text-white flex items-center gap-2">
        <Gift className="text-primary" /> Referral Program
      </h1>

      {/* How it works */}
      <div className="glass-panel p-4 rounded-2xl border border-primary/20">
        <h2 className="text-sm font-bold text-primary mb-3">How it works (እንዴት ይሰራል)</h2>
        <div className="flex flex-col gap-2 text-sm text-white/80">
          <div className="flex items-start gap-2">
            <span className="text-primary font-bold">1.</span>
            <span>Share your referral link with friends</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-primary font-bold">2.</span>
            <span>They join and deposit money</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-primary font-bold">3.</span>
            <span>You earn <strong className="text-primary">2 ETB</strong> bonus every day they deposit</span>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Total Refs", value: data?.total_referrals ?? 0, icon: Users, color: "text-white" },
          { label: "Active Today", value: data?.active_referrals ?? 0, icon: Star, color: "text-amber-400" },
          { label: "Total Earned", value: `${(data?.total_earned ?? 0).toFixed(2)} ETB`, icon: Gift, color: "text-primary" },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="glass-panel p-3 rounded-xl flex flex-col items-center gap-1">
            <Icon className={`w-5 h-5 ${color}`} />
            <p className={`font-black text-lg ${color}`}>{value}</p>
            <p className="text-[10px] text-muted-foreground text-center">{label}</p>
          </div>
        ))}
      </div>

      {/* Link */}
      <div className="glass-panel p-4 rounded-2xl flex flex-col gap-3">
        <p className="text-xs text-muted-foreground uppercase tracking-wide font-semibold">Your Referral Link</p>
        <div className="flex items-center gap-2 bg-background/60 rounded-xl p-3 border border-white/5">
          <p className="flex-1 text-xs text-white/70 font-mono break-all">
            {data?.referral_link ?? "Loading..."}
          </p>
          <button
            onClick={copyLink}
            className="flex-shrink-0 p-2 rounded-lg bg-primary/20 hover:bg-primary/30 text-primary transition"
          >
            <Copy className="w-4 h-4" />
          </button>
        </div>
        <p className="text-center text-xs text-muted-foreground">
          Code: <strong className="text-white font-mono">{data?.referral_code}</strong>
        </p>
      </div>

      {/* Referral List */}
      {data?.referrals && data.referrals.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="font-bold text-white text-sm">Your Referrals</h3>
          {data.referrals.map((r, i) => (
            <div key={i} className="glass-panel p-3 rounded-xl flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className={`w-2 h-2 rounded-full ${r.is_active ? "bg-green-500" : "bg-white/20"}`} />
                <p className="text-sm font-semibold text-white">@{r.username}</p>
              </div>
              <div className="text-right">
                <p className="text-primary text-sm font-bold">{r.earned.toFixed(2)} ETB</p>
                <p className="text-[10px] text-muted-foreground">{new Date(r.joined_at).toLocaleDateString()}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
