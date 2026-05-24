import { useState, useEffect, useCallback } from "react";
import { useRoute, useLocation } from "wouter";
import { useGetGameState, useClaimBingo } from "@workspace/api-client-react";
import { useStore } from "@/store";
import { useGameWebSocket } from "@/hooks/useGameWebSocket";
import { BingoCard } from "@/components/BingoCard";
import { Volume2, VolumeX, LogOut, Trophy, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";

export default function Game() {
  const [, params] = useRoute("/game/:roundId");
  const roundId = params?.roundId || "";
  const [, setLocation] = useLocation();
  
  const { telegramId, isAutoMark, toggleAutoMark, soundEnabled, toggleSound } = useStore();
  const headers = { "x-user-id": telegramId || "" };

  const { data: gameState, refetch } = useGetGameState(roundId, { request: { headers } }, { query: { enabled: !!telegramId && !!roundId } });
  const claimMutation = useClaimBingo({ request: { headers } });

  const { lastMessage, sendMessage } = useGameWebSocket(roundId, false);
  
  const [calledNumbers, setCalledNumbers] = useState<number[]>([]);
  const [currentBall, setCurrentBall] = useState<{number: number, letter: string} | null>(null);
  const [winner, setWinner] = useState<{username: string, prize: number} | null>(null);
  // Manual tracking for non-auto mode
  const [manuallyMarked, setManuallyMarked] = useState<Set<number | string>>(new Set(["FREE"]));

  useEffect(() => {
    if (gameState?.called_numbers) {
      setCalledNumbers(gameState.called_numbers);
    }
  }, [gameState?.called_numbers]);

  // Audio syntesis
  const playSound = useCallback((type: 'call' | 'win', textEn?: string, textAm?: string) => {
    if (!soundEnabled) return;
    
    if (type === 'win') {
      const audio = new Audio(`${import.meta.env.BASE_URL}sounds/win.mp3`); // Mock path, fallback below
      audio.play().catch(() => {});
      return;
    }

    if (textEn && textAm) {
      try {
        const uEn = new SpeechSynthesisUtterance(textEn);
        uEn.lang = 'en-US';
        const uAm = new SpeechSynthesisUtterance(textAm);
        uAm.lang = 'am-ET';
        window.speechSynthesis.speak(uEn);
        window.speechSynthesis.speak(uAm);
      } catch (e) {
        console.error("Speech synthesis failed", e);
      }
    }
  }, [soundEnabled]);

  useEffect(() => {
    if (!lastMessage) return;
    
    switch (lastMessage.type) {
      case 'ball_called':
        setCalledNumbers(lastMessage.history);
        setCurrentBall({ number: lastMessage.number, letter: lastMessage.letter });
        playSound('call', `${lastMessage.letter} ${lastMessage.number}`, `${lastMessage.letter} ${lastMessage.number}`);
        break;
      case 'game_over':
        setWinner({ username: lastMessage.winnerUsername, prize: lastMessage.prize });
        playSound('win');
        setTimeout(() => {
          setLocation('/');
        }, 5000);
        break;
    }
  }, [lastMessage, playSound, setLocation]);

  const handleMark = (val: number | string) => {
    if (isAutoMark) return; // Ignore manual clicks if auto is on
    setManuallyMarked(prev => {
      const next = new Set(prev);
      if (next.has(val)) next.delete(val);
      else next.add(val);
      return next;
    });
  };

  const handleClaim = async (cardId: number) => {
    try {
      const res = await claimMutation.mutateAsync({ roundId, data: { card_id: cardId } });
      if (res.valid) {
        toast.success(res.message);
      } else {
        toast.error(res.message || "Invalid BINGO! (ጉዞ ያጣሉ)");
      }
    } catch (err: any) {
      toast.error(err.message || "Error claiming bingo");
    }
  };

  if (!gameState) return <div className="p-8 text-center text-white">Loading game...</div>;

  // Determine which marks to show
  const autoMarkedSet = new Set(["FREE", ...calledNumbers]);
  const activeMarks = isAutoMark ? autoMarkedSet : manuallyMarked;

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-background">
      
      {/* Top Bar */}
      <div className="glass-panel px-4 py-3 flex items-center justify-between z-20">
        <div className="flex gap-4">
          <div className="flex flex-col">
            <span className="text-[10px] text-muted-foreground uppercase">Game ID</span>
            <span className="text-sm font-bold text-white">#{roundId.slice(0,6)}</span>
          </div>
          <div className="flex flex-col">
            <span className="text-[10px] text-muted-foreground uppercase">Derash</span>
            <span className="text-sm font-bold text-accent">{gameState.pot.toFixed(2)} ETB</span>
          </div>
        </div>
        
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10">
            <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
            <span className="text-xs font-bold text-white">{gameState.player_count} Playing</span>
          </div>
        </div>
      </div>

      {/* Main Layout */}
      <div className="flex-1 flex flex-col md:flex-row relative z-10">
        
        {/* LEFT / TOP PANEL: Ball Caller & History */}
        <div className="w-full md:w-1/3 bg-black/40 border-b md:border-r md:border-b-0 border-white/5 flex flex-col p-4">
          
          {/* Main Ball Display */}
          <div className="flex-1 flex flex-col items-center justify-center py-4">
            <AnimatePresence mode="wait">
              {currentBall ? (
                <motion.div
                  key={currentBall.number}
                  initial={{ scale: 0.5, opacity: 0, rotateY: 90 }}
                  animate={{ scale: 1, opacity: 1, rotateY: 0 }}
                  exit={{ scale: 1.5, opacity: 0 }}
                  className="w-32 h-32 md:w-48 md:h-48 rounded-full ball-gradient-active flex flex-col items-center justify-center border-4 border-primary/50"
                >
                  <span className="text-2xl md:text-4xl font-display font-black text-black/50 -mb-2">{currentBall.letter}</span>
                  <span className="text-5xl md:text-7xl font-display font-black text-black">{currentBall.number}</span>
                </motion.div>
              ) : (
                <div className="w-32 h-32 md:w-48 md:h-48 rounded-full ball-gradient flex items-center justify-center opacity-50">
                  <span className="text-xl text-black/40 font-bold">Waiting...</span>
                </div>
              )}
            </AnimatePresence>
          </div>

          {/* Ticker / History */}
          <div className="h-16 w-full flex items-center gap-2 overflow-x-auto hide-scrollbar px-2">
            {[...calledNumbers].reverse().slice(0, 10).map((num, i) => {
              // Basic logic to get letter, assuming standard 1-75 distribution
              const letter = num <= 15 ? 'B' : num <= 30 ? 'I' : num <= 45 ? 'N' : num <= 60 ? 'G' : 'O';
              return (
                <div key={num} className={`flex-shrink-0 w-12 h-12 rounded-full flex flex-col items-center justify-center border ${i===0 ? 'bg-primary border-primary text-black' : 'bg-white/10 border-white/10 text-white'}`}>
                  <span className="text-[10px] font-bold opacity-80">{letter}</span>
                  <span className="text-sm font-black leading-none">{num}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* RIGHT / BOTTOM PANEL: Bingo Cards */}
        <div className="w-full md:w-2/3 flex-1 overflow-y-auto p-4 flex flex-col gap-6 hide-scrollbar relative">
          
          {/* Controls */}
          <div className="flex items-center justify-between bg-card/80 p-2 rounded-xl backdrop-blur-md border border-white/5">
            <div className="flex items-center gap-3 px-2">
              <span className="text-sm font-bold text-white">AUTO-MARK</span>
              <button 
                onClick={toggleAutoMark}
                className={`w-12 h-6 rounded-full transition-colors relative ${isAutoMark ? 'bg-primary' : 'bg-white/20'}`}
              >
                <div className={`w-5 h-5 bg-white rounded-full absolute top-0.5 transition-transform ${isAutoMark ? 'translate-x-6' : 'translate-x-0.5'}`} />
              </button>
            </div>
            
            <div className="flex gap-2">
              <button onClick={toggleSound} className="p-2 rounded-lg bg-white/10 text-white hover:bg-white/20">
                {soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
              </button>
              <button onClick={() => setLocation('/')} className="p-2 rounded-lg bg-destructive/20 text-destructive hover:bg-destructive/40">
                <LogOut className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Cards */}
          <div className="flex flex-col gap-6 pb-20">
            {gameState.my_cards.map(card => (
              <div key={card.id} className="relative">
                <BingoCard 
                  cardData={card} 
                  markedNumbers={activeMarks} 
                  onMark={handleMark}
                />
                <button
                  onClick={() => handleClaim(card.id)}
                  className="absolute -bottom-5 left-1/2 -translate-x-1/2 px-8 py-3 rounded-full bg-gradient-to-r from-accent to-primary text-black font-black text-xl shadow-[0_0_20px_hsl(var(--primary)/0.6)] hover:scale-105 active:scale-95 transition-all z-30"
                >
                  BINGO!
                </button>
              </div>
            ))}
          </div>

        </div>
      </div>

      {/* Winner Overlay */}
      <AnimatePresence>
        {winner && (
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="absolute inset-0 z-50 bg-black/80 backdrop-blur-sm flex flex-col items-center justify-center p-4 text-center"
          >
            <motion.div 
              initial={{ scale: 0.5, y: 50 }} animate={{ scale: 1, y: 0 }}
              className="glass-panel border-primary/50 p-8 rounded-3xl max-w-sm w-full relative overflow-hidden"
            >
              <div className="absolute inset-0 bg-primary/20 animate-pulse" />
              <Trophy className="w-24 h-24 text-primary mx-auto mb-4 drop-shadow-[0_0_15px_rgba(255,140,0,0.8)]" />
              <h2 className="text-4xl font-display font-black text-white mb-2">WINNER!</h2>
              <p className="text-2xl text-primary font-bold mb-4">{winner.username}</p>
              <p className="text-lg text-white/80">Prize: <span className="text-white font-bold">{winner.prize.toFixed(2)} ETB</span></p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
