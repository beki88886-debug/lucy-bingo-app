import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface BallProps {
  number: number;
  size?: "sm" | "md" | "lg" | "xl";
  isNew?: boolean;
  className?: string;
}

export function Ball({ number, size = "md", isNew = false, className }: BallProps) {
  const sizes = {
    sm: "w-8 h-8 text-xs",
    md: "w-12 h-12 text-base",
    lg: "w-16 h-16 text-xl",
    xl: "w-24 h-24 text-4xl shadow-[0_0_30px_rgba(255,183,3,0.6)]",
  };

  const getLetter = (num: number) => {
    if (num <= 15) return "B";
    if (num <= 30) return "I";
    if (num <= 45) return "N";
    if (num <= 60) return "G";
    return "O";
  };

  return (
    <motion.div
      initial={isNew ? { scale: 0, rotate: -180 } : false}
      animate={{ scale: 1, rotate: 0 }}
      transition={{ type: "spring", stiffness: 200, damping: 15 }}
      className={cn(
        "relative rounded-full flex flex-col items-center justify-center font-display font-bold text-gray-900 shrink-0",
        "bg-[radial-gradient(circle_at_30%_30%,_#ffffff_0%,_#e2e8f0_60%,_#94a3b8_100%)]",
        "shadow-lg border-2 border-white/20",
        sizes[size],
        className
      )}
    >
      <div className="absolute inset-0 rounded-full shadow-[inset_-4px_-4px_10px_rgba(0,0,0,0.3)] pointer-events-none" />
      
      {size !== "sm" && (
        <span className="text-[0.6em] text-red-600 leading-none -mb-1 opacity-80">
          {getLetter(number)}
        </span>
      )}
      <span className="leading-tight z-10">{number}</span>
    </motion.div>
  );
}
