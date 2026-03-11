import { motion, AnimatePresence } from "framer-motion";
import { BingoCard } from "@workspace/api-client-react";
import { cn } from "@/lib/utils";

interface BingoGridProps {
  card: BingoCard;
  calledNumbers: number[];
}

export function BingoGrid({ card, calledNumbers }: BingoGridProps) {
  const letters = ["B", "I", "N", "G", "O"];
  
  // Convert column-based data to row-based data for grid rendering
  const rows = Array.from({ length: 5 }).map((_, rowIndex) => {
    return [
      card.B[rowIndex],
      card.I[rowIndex],
      card.N[rowIndex],
      card.G[rowIndex],
      card.O[rowIndex],
    ];
  });

  return (
    <div className="w-full max-w-md mx-auto bg-white p-2 sm:p-4 rounded-2xl shadow-[0_0_40px_rgba(0,0,0,0.5)] border-4 border-primary">
      {/* Header */}
      <div className="grid grid-cols-5 gap-1 sm:gap-2 mb-2">
        {letters.map((letter, i) => (
          <div 
            key={letter} 
            className={cn(
              "flex items-center justify-center py-2 sm:py-4 rounded-lg font-display text-2xl sm:text-4xl font-black text-white",
              i === 0 && "bg-red-500",
              i === 1 && "bg-blue-500",
              i === 2 && "bg-green-500",
              i === 3 && "bg-yellow-500",
              i === 4 && "bg-purple-500",
            )}
          >
            {letter}
          </div>
        ))}
      </div>

      {/* Grid Cells */}
      <div className="grid grid-cols-5 gap-1 sm:gap-2">
        {rows.map((row, rIndex) => (
          row.map((cellValue, cIndex) => {
            const isFree = cellValue === "FREE";
            const isCalled = isFree || (typeof cellValue === 'number' && calledNumbers.includes(cellValue));
            
            return (
              <div 
                key={`${rIndex}-${cIndex}`}
                className={cn(
                  "relative aspect-square flex items-center justify-center rounded-lg border-2",
                  "font-display font-bold text-lg sm:text-2xl transition-colors duration-300",
                  isFree ? "bg-primary/20 border-primary text-primary" : "bg-gray-50 border-gray-200 text-gray-800"
                )}
              >
                <span className={cn("relative z-10", isFree && "text-sm sm:text-lg")}>
                  {cellValue}
                </span>

                <AnimatePresence>
                  {isCalled && (
                    <motion.div
                      initial={{ scale: 2, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ type: "spring", bounce: 0.5 }}
                      className="absolute inset-0 flex items-center justify-center z-20 pointer-events-none"
                    >
                      <div className="w-4/5 h-4/5 rounded-full bg-red-500/80 mix-blend-multiply flex items-center justify-center shadow-inner">
                         <div className="w-1/2 h-1/2 rounded-full bg-red-600/50 blur-sm" />
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })
        ))}
      </div>
    </div>
  );
}
