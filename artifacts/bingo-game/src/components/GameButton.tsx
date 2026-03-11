import { ButtonHTMLAttributes, forwardRef } from "react";
import { motion, HTMLMotionProps } from "framer-motion";
import { cn } from "@/lib/utils";

interface GameButtonProps extends Omit<HTMLMotionProps<"button">, "ref"> {
  variant?: "primary" | "secondary" | "accent" | "destructive" | "glass";
  size?: "sm" | "md" | "lg" | "xl";
  isLoading?: boolean;
}

export const GameButton = forwardRef<HTMLButtonElement, GameButtonProps>(
  ({ className, variant = "primary", size = "md", isLoading, children, disabled, ...props }, ref) => {
    
    const variants = {
      primary: "bg-gradient-to-b from-primary to-[#d49800] text-primary-foreground shadow-[0_0_20px_rgba(255,183,3,0.4)] border border-primary/50",
      secondary: "bg-gradient-to-b from-secondary to-secondary/80 text-secondary-foreground border border-white/10",
      accent: "bg-gradient-to-b from-accent to-[#00c2a8] text-accent-foreground shadow-[0_0_20px_rgba(0,245,212,0.4)] border border-accent/50",
      destructive: "bg-gradient-to-b from-destructive to-[#d90429] text-destructive-foreground shadow-[0_0_20px_rgba(255,0,110,0.4)] border border-destructive/50",
      glass: "bg-white/10 backdrop-blur-md border border-white/20 text-white hover:bg-white/20",
    };

    const sizes = {
      sm: "px-4 py-2 text-sm",
      md: "px-6 py-3 text-base font-semibold",
      lg: "px-8 py-4 text-lg font-bold",
      xl: "px-12 py-5 text-xl font-bold uppercase tracking-wider",
    };

    return (
      <motion.button
        ref={ref}
        whileHover={{ scale: disabled || isLoading ? 1 : 1.02 }}
        whileTap={{ scale: disabled || isLoading ? 1 : 0.98 }}
        disabled={disabled || isLoading}
        className={cn(
          "relative rounded-xl overflow-hidden transition-colors duration-300",
          "disabled:opacity-50 disabled:cursor-not-allowed",
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      >
        <span className="relative z-10 flex items-center justify-center gap-2">
          {isLoading ? (
            <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
          ) : children}
        </span>
        
        {/* Shine effect overlay */}
        <div className="absolute inset-0 z-0 bg-gradient-to-tr from-white/0 via-white/20 to-white/0 opacity-0 hover:opacity-100 transition-opacity duration-500" />
      </motion.button>
    );
  }
);
GameButton.displayName = "GameButton";
