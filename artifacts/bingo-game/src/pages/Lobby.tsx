import { useState, useEffect, useRef } from "react";
import { useRoute, useLocation } from "wouter";
import { useStore } from "@/store";
import { useGameWebSocket } from "@/hooks/useGameWebSocket";
import { ArrowLeft, Clock, Users } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";

const TOTAL_CARDS = 400;

export default function Lobby() {
  const [, params] = useRoute("/room/:roomId");
  const roomId = params?.roomId || "";
  const [, setLocation] = useLocation();
  const telegramId = useStore((s) => s.telegramId);

  const { lastMessage, sendMessage, connected } = useGameWebSocket(roomId ?? "", true);

  // WS-driven state
  const [takenCards, setTakenCards] = useState<Record<string, string>>({}); // cardId → userId
  const [timer, setTimer] = useState<number | null>(null);
  const [playerCount, setPlayerCount] = useState(0);

  const myCards = Object.entries(takenCards)
    .filter(([, uid]) => uid === telegramId)
    .map(([id]) => Number(id));

  useEffect(() => {
    if (!lastMessage) return;
    switch (lastMessage.type) {
      case "room_state":
        setTakenCards(lastMessage.takenCards as Record<string, string>);
        setTimer(lastMessage.timer);
        setPlayerCount(Object.keys(lastMessage.takenCards).length);
        break;
      case "card_taken":
        setTakenCards(prev => ({ ...prev, [lastMessage.cardId]: lastMessage.userId }));
        if (lastMessage.userId !== telegramId) setPlayerCount(prev => prev + 1);
        break;
      case "card_released":
        setTakenCards(prev => {
          const next = { ...prev };
          delete next[lastMessage.cardId];
          return next;
        });
        break;
      case "timer_start":
      case "timer_update":
        setTimer(lastMessage.seconds);
        break;
      case "game_start":
        toast.success("🎉 ጨዋታ ጀምሯል! Game starting!");
        setLocation(`/game/${lastMessage.roundId}`);
        break;
      case "room_reset":
        setTakenCards({});
        setTimer(null);
        setPlayerCount(0);
        break;
    }
  }, [lastMessage, telegramId, setLocation]);

  const handleCardClick = (cardId: number) => {
    if (!connected) {
      toast.error("ግንኙነት ተቋርጧል — Connection lost");
      return;
    }
    const ownerId = takenCards[cardId];
    if (ownerId && ownerId !== telegramId) {
      toast.error("ካርዱ ተወስዷል — Card taken");
      return;
    }
    if (!ownerId && myCards.length >= 2) {
      toast.error("ከ2 ካርድ በላይ አይሆንም — Max 2 cards");
      return;
    }
    sendMessage({ type: "select_card", roomId, cardId });
  };

  const handleLeave = () => {
    // Release all my cards
    myCards.forEach(cardId => sendMessage({ type: "select_card", roomId, cardId }));
    setLocation("/");
  };

  const betAmount = roomId.split("-")[1] || "?";

  return (
    <div className="flex-1 flex flex-col h-screen pb-0">
      {/* Header */}
      <div className="flex items-center justify-between px-4 pt-4 pb-3 border-b border-white/5">
        <button
          onClick={handleLeave}
          className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center hover:bg-white/10 transition"
        >
          <ArrowLeft className="w-5 h-5 text-white" />
        </button>
        <div className="text-center">
          <h1 className="text-xl font-bold text-white">
            {betAmount} <span className="text-primary">ETB Lobby</span>
          </h1>
          <p className="text-[11px] text-muted-foreground">ካርድ ይምረጡ — Select your cards</p>
        </div>
        <div className="flex flex-col items-end gap-0.5">
          <div className={`w-2.5 h-2.5 rounded-full ${connected ? "bg-green-500" : "bg-red-500"}`} />
          <span className="text-[9px] text-muted-foreground">{connected ? "Live" : "..."}</span>
        </div>
      </div>

      {/* Info Bar */}
      <div className="flex items-center justify-between px-4 py-2.5 glass-panel mx-4 mt-3 rounded-xl">
        <div className="flex items-center gap-2 text-white text-sm">
          <Users className="w-4 h-4 text-primary" />
          <span>{playerCount} Players</span>
        </div>

        <AnimatePresence mode="wait">
          {timer !== null && timer > 0 ? (
            <motion.div
              key="timer"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="flex items-center gap-1.5 text-amber-400 font-bold text-sm"
            >
              <Clock className="w-4 h-4 animate-pulse" />
              <span>{timer}s to start</span>
            </motion.div>
          ) : (
            <motion.p key="waiting" className="text-xs text-muted-foreground">
              Waiting for players…
            </motion.p>
          )}
        </AnimatePresence>

        <div className="text-sm font-bold text-white">
          {myCards.length}/2 <span className="text-muted-foreground font-normal text-xs">cards</span>
        </div>
      </div>

      {/* Card Grid — scrollable */}
      <div className="flex-1 overflow-y-auto px-4 py-3 hide-scrollbar">
        <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-6">
          {Array.from({ length: TOTAL_CARDS }, (_, i) => i + 1).map((cardId) => {
            const ownerId = takenCards[cardId];
            const isMine = ownerId === telegramId;
            const isTaken = !!ownerId && !isMine;

            return (
              <button
                key={cardId}
                onClick={() => handleCardClick(cardId)}
                disabled={isTaken}
                className={`
                  aspect-square rounded-xl text-sm font-bold transition-all duration-150 relative
                  ${isMine
                    ? "bg-primary text-black shadow-[0_0_12px_rgba(255,140,0,0.5)] scale-105 z-10"
                    : isTaken
                    ? "bg-white/5 text-white/20 cursor-not-allowed"
                    : "bg-white/10 text-white hover:bg-white/20 active:scale-95"}
                `}
              >
                {cardId}
                {isMine && (
                  <span className="absolute top-0.5 right-0.5 text-[8px]">✓</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom CTA */}
      <div className="px-4 pb-6 pt-3 border-t border-white/5">
        <button
          disabled={myCards.length === 0}
          onClick={() => {
            if (myCards.length > 0) {
              toast.info(
                myCards.length === 1
                  ? `Card ${myCards[0]} selected — waiting for game to start`
                  : `Cards ${myCards.join(" & ")} selected — waiting for game to start`
              );
            }
          }}
          className={`w-full h-14 rounded-2xl font-black text-lg transition-all ${
            myCards.length > 0
              ? "bg-gradient-to-r from-primary to-amber-500 text-black shadow-lg shadow-primary/25 hover:brightness-110 active:scale-[0.98]"
              : "bg-white/5 text-white/30 cursor-not-allowed"
          }`}
        >
          {myCards.length > 0
            ? `Ready ✓ — Card${myCards.length > 1 ? "s" : ""} ${myCards.join(" & ")}`
            : "Select a card to play"}
        </button>
      </div>
    </div>
  );
}
