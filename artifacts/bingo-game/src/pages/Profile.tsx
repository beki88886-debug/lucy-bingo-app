import { useStore } from "@/store";
import { User, Star, Calendar, Trophy, Gift } from "lucide-react";
import { Link } from "wouter";

export default function Profile() {
  const { user, telegramId } = useStore();

  const isAdmin = telegramId === "7014351193";

  return (
    <div className="flex-1 p-4 pt-6 flex flex-col gap-5 pb-28">
      <h1 className="text-2xl font-black text-white flex items-center gap-2">
        <User className="text-primary" /> Profile
      </h1>

      {/* Avatar & Name */}
      <div className="glass-panel p-6 rounded-2xl flex flex-col items-center gap-3">
        <div className="w-20 h-20 rounded-full bg-primary/20 border-2 border-primary/40 flex items-center justify-center text-4xl">
          {isAdmin ? "👑" : "🎮"}
        </div>
        <div className="text-center">
          <p className="text-xl font-black text-white">@{user?.username ?? telegramId}</p>
          {user?.full_name && <p className="text-sm text-muted-foreground mt-0.5">{user.full_name}</p>}
          {isAdmin && (
            <span className="inline-block mt-2 px-3 py-1 rounded-full bg-primary/20 text-primary text-xs font-bold">
              ADMIN 👑
            </span>
          )}
          {user?.is_premium && !isAdmin && (
            <span className="inline-block mt-2 px-3 py-1 rounded-full bg-amber-500/20 text-amber-400 text-xs font-bold">
              ⭐ PREMIUM
            </span>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3">
        <div className="glass-panel p-4 rounded-xl">
          <Trophy className="w-5 h-5 text-amber-400 mb-2" />
          <p className="text-xl font-black text-white">{(user?.real_balance ?? 0).toFixed(2)}</p>
          <p className="text-xs text-muted-foreground">Real Balance (ETB)</p>
        </div>
        <div className="glass-panel p-4 rounded-xl">
          <Gift className="w-5 h-5 text-primary mb-2" />
          <p className="text-xl font-black text-primary">{(user?.bonus_balance ?? 0).toFixed(2)}</p>
          <p className="text-xs text-muted-foreground">Bonus Balance (ETB)</p>
        </div>
        <div className="glass-panel p-4 rounded-xl">
          <Star className="w-5 h-5 text-green-400 mb-2" />
          <p className="text-xl font-black text-white">{(user?.lifetime_deposit ?? 0).toFixed(2)}</p>
          <p className="text-xs text-muted-foreground">Lifetime Deposit (ETB)</p>
        </div>
        <div className="glass-panel p-4 rounded-xl">
          <Calendar className="w-5 h-5 text-blue-400 mb-2" />
          <p className="text-lg font-black text-white">
            {user?.created_at ? new Date(user.created_at).toLocaleDateString() : "—"}
          </p>
          <p className="text-xs text-muted-foreground">Member Since</p>
        </div>
      </div>

      {/* Referral Code */}
      {user?.referral_code && (
        <div className="glass-panel p-4 rounded-2xl">
          <p className="text-xs text-muted-foreground uppercase tracking-wide mb-2">Your Referral Code</p>
          <div className="flex items-center justify-between">
            <p className="text-2xl font-mono font-black text-primary">{user.referral_code}</p>
            <Link href="/referral">
              <button className="px-4 py-2 rounded-xl bg-primary/20 text-primary text-sm font-bold hover:bg-primary/30 transition">
                Share →
              </button>
            </Link>
          </div>
        </div>
      )}

      {/* Premium unlock progress */}
      {!user?.is_premium && (
        <div className="glass-panel p-4 rounded-2xl">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm font-bold text-white">Real Wallet Progress</p>
            <p className="text-xs text-primary font-bold">{(user?.lifetime_deposit ?? 0).toFixed(0)} / 50 ETB</p>
          </div>
          <div className="h-2 bg-white/10 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-primary to-amber-400 rounded-full transition-all"
              style={{ width: `${Math.min(100, ((user?.lifetime_deposit ?? 0) / 50) * 100)}%` }}
            />
          </div>
          <p className="text-xs text-muted-foreground mt-2">
            Deposit {Math.max(0, 50 - (user?.lifetime_deposit ?? 0)).toFixed(0)} more ETB to unlock Real Wallet
          </p>
        </div>
      )}
    </div>
  );
}
