import { BingoCardData } from "@workspace/api-client-react";
import { motion } from "framer-motion";

interface BingoCardProps {
  cardData: BingoCardData;
  markedNumbers: Set<number | string>;
  onMark?: (number: number | string) => void;
  className?: string;
}

export function BingoCard({ cardData, markedNumbers, onMark, className = "" }: BingoCardProps) {
  const columns = ['B', 'I', 'N', 'G', 'O'] as const;
  
  return (
    <div className={`glass-panel p-2 md:p-4 rounded-2xl w-full aspect-square flex flex-col ${className}`}>
      {/* Header */}
      <div className="grid grid-cols-5 gap-1 md:gap-2 mb-2">
        {columns.map((col) => (
          <div key={col} className="text-center font-display font-black text-xl md:text-3xl text-primary text-glow">
            {col}
          </div>
        ))}
      </div>
      
      {/* Grid */}
      <div className="flex-1 grid grid-cols-5 gap-1 md:gap-2">
        {Array.from({ length: 5 }).map((_, rowIndex) => (
          columns.map((col, colIndex) => {
            const cellValue = cardData[col][rowIndex];
            const isFree = cellValue === "FREE";
            const isMarked = isFree || markedNumbers.has(cellValue);
            
            return (
              <button
                key={`${col}-${rowIndex}`}
                onClick={() => !isFree && onMark?.(cellValue)}
                className={`
                  relative rounded-lg md:rounded-xl font-bold text-sm md:text-xl flex items-center justify-center
                  transition-all duration-300 overflow-hidden
                  ${isMarked ? 'text-white' : 'bg-secondary/80 text-foreground hover:bg-secondary border border-white/5'}
                `}
              >
                {isMarked && (
                  <motion.div 
                    layoutId={`dauber-${cardData.id}-${cellValue}`}
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className="absolute inset-0 dauber-mark opacity-90"
                  />
                )}
                
                <span className="relative z-10 drop-shadow-md">
                  {isFree ? "🇪🇹" : cellValue}
                </span>
              </button>
            );
          })
        ))}
      </div>
    </div>
  );
}
