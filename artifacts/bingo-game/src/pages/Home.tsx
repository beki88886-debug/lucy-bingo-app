import { Link } from "wouter";
import { useGetRooms } from "@workspace/api-client-react";
import { useStore } from "@/store";
import { Users, Coins, ChevronRight, Clock } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

export default function Home() {
  const { telegramId, isRegistered, user } = useStore();
  const headers = { "x-user-id": telegramId || "" };

  const { data: roomsRes, isLoading: roomsLoading } = useGetRooms({
    request: { headers },
    query: { enabled: !!telegramId, refetchInterval: 5000 },
  });

  const betLabels: Record<number, string> = { 10: "ዝቅተኛ", 20: "መካከለኛ", 30: "ከፍተኛ", 50: "VIP" };

  return (
    <div className="flex-1 flex flex-col p-4 pt-6 gap-5">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-display font-black text-white" style={{ textShadow: "0 0 20px hsl(32 100% 52% / 0.5)" }}>
            Lucy Bingo
          </h1>
          <p className="text-primary font-semibold text-base mt-0.5">ሉሲ ቢንጎ</p>
        </div>
        <div className="w-16 h-16 rounded-2xl bg-primary/20 border border-primary/30 flex items-center justify-center overflow-hidden">
          <span className="text-3xl">🎱</span>
        </div>
      </div>

      {/* Balance Panel */}
      <div className="glass-panel p-4 rounded-2xl flex flex-col gap-3">
        <div className="flex items-center gap-2 text-muted-foreground text-xs font-semibold uppercase tracking-wide">
          <Coins className="w-4 h-4 text-primary" />
          <span>My Balances — ሚዛን</span>
        </div>

        {!isRegistered ? (
          <Skeleton className="h-16 w-full rounded-xl bg-white/5" />
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-background/60 rounded-xl p-3 border border-white/5">
              <p className="text-[11px] text-muted-foreground mb-1 uppercase tracking-wide">Real Wallet</p>
              <p className="text-2xl font-black text-white">
                {(user?.real_balance ?? 0).toFixed(2)}
                <span className="text-xs font-normal text-primary ml-1">ETB</span>
              </p>
              {!user?.is_premium && (
                <p className="text-[10px] text-yellow-500/80 mt-1">Deposit 50+ ETB to unlock</p>
              )}
            </div>
            <div className="bg-background/60 rounded-xl p-3 border border-primary/20 relative overflow-hidden">
              <div className="absolute -right-3 -top-3 w-14 h-14 bg-primary/15 rounded-full blur-xl" />
              <p className="text-[11px] text-muted-foreground mb-1 uppercase tracking-wide">Bonus Wallet</p>
              <p className="text-2xl font-black text-primary">
                {(user?.bonus_balance ?? 0).toFixed(2)}
                <span className="text-xs font-normal text-white/60 ml-1">ETB</span>
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Welcome bonus badge */}
      {isRegistered && user && user.bonus_balance > 0 && user.lifetime_deposit === 0 && (
        <div className="flex items-center gap-3 p-3 rounded-xl bg-primary/10 border border-primary/20">
          <span className="text-2xl">🎁</span>
          <div>
            <p className="text-sm font-bold text-primary">Welcome Bonus Active!</p>
            <p className="text-xs text-white/60">ገቢ አድርግ ።። ሂሳቦን ክፍት አድርግ</p>
          </div>
        </div>
      )}

      {/* Rooms */}
      <div className="flex flex-col gap-3 pb-28">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          Play Tables
          <span className="text-sm font-normal text-muted-foreground">(የመጫወቻ ጠረጴዛዎች)</span>
        </h2>

        {roomsLoading || !isRegistered ? (
          Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-20 w-full rounded-2xl bg-white/5" />
          ))
        ) : (
          roomsRes?.rooms?.map((room) => (
            <Link key={room.id} href={`/room/${room.id}`}>
              <div className="glass-panel p-4 rounded-2xl flex items-center justify-between hover:border-primary/40 hover:bg-card/95 transition-all cursor-pointer group active:scale-[0.98]">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-full bg-primary/15 border border-primary/20 flex flex-col items-center justify-center group-hover:bg-primary group-hover:border-primary transition-colors">
                    <span className="font-black text-xl text-primary group-hover:text-black transition-colors leading-none">{room.bet_amount}</span>
                    <span className="text-[9px] text-primary/60 group-hover:text-black/60 transition-colors">ETB</span>
                  </div>
                  <div>
                    <h3 className="font-bold text-base text-white">{betLabels[room.bet_amount] ?? "Table"} Table</h3>
                    <div className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
                      <Users className="w-3 h-3" />
                      <span>{room.player_count} playing</span>
                      {room.pot > 0 && (
                        <span className="ml-2 text-primary font-semibold">Pot: {room.pot} ETB</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col items-end gap-1.5">
                  {room.status === "starting" && (
                    <span className="px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-400 text-[11px] font-bold flex items-center gap-1 animate-pulse">
                      <Clock className="w-3 h-3" /> {room.timer_seconds}s
                    </span>
                  )}
                  {room.status === "in_progress" && (
                    <span className="px-2.5 py-1 rounded-full bg-red-500/20 text-red-400 text-[11px] font-bold">
                      🔴 Live
                    </span>
                  )}
                  {room.status === "waiting" && (
                    <span className="px-2.5 py-1 rounded-full bg-white/10 text-white/60 text-[11px] font-semibold">
                      Waiting
                    </span>
                  )}
                  <ChevronRight className="w-5 h-5 text-muted-foreground group-hover:text-primary transition-colors" />
                </div>
              </div>
            </Link>
          ))
        )}
      </div>
    </div>
  );
}
