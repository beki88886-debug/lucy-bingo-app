import { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { Home, Wallet, Gift, BookOpen, User, Shield } from "lucide-react";
import { useStore } from "@/store";
import { motion, AnimatePresence } from "framer-motion";

export function Layout({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const user = useStore(s => s.user);
  
  const isAdmin = user?.telegram_id === "7014351193";

  const navItems = [
    { href: "/", icon: Home, label: "Home" },
    { href: "/wallet", icon: Wallet, label: "Wallet" },
    { href: "/referral", icon: Gift, label: "Referral" },
    { href: "/rules", icon: BookOpen, label: "Rules" },
    { href: "/profile", icon: User, label: "Profile" },
  ];

  if (isAdmin) {
    navItems.push({ href: "/admin", icon: Shield, label: "Admin" });
  }

  // Hide bottom nav in game room to maximize screen space
  const isGameRoute = location.startsWith('/game/');

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col relative max-w-[480px] mx-auto overflow-hidden shadow-2xl shadow-black/50">
      
      {/* Dynamic Background Image Layer */}
      <div 
        className="absolute inset-0 z-0 opacity-20 pointer-events-none bg-cover bg-center"
        style={{ backgroundImage: `url(${import.meta.env.BASE_URL}images/hero-bg.png)` }}
      />

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col relative z-10 overflow-y-auto pb-24 hide-scrollbar">
        <AnimatePresence mode="wait">
          <motion.div
            key={location}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="flex-1 flex flex-col"
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Bottom Navigation */}
      {!isGameRoute && (
        <nav className="absolute bottom-0 left-0 right-0 z-50 glass-panel border-t border-white/10 px-4 py-3 rounded-t-2xl pb-safe">
          <div className="flex justify-between items-center max-w-sm mx-auto">
            {navItems.map((item) => {
              const isActive = location === item.href;
              const Icon = item.icon;
              return (
                <Link 
                  key={item.href} 
                  href={item.href}
                  className={`flex flex-col items-center gap-1 p-2 rounded-xl transition-all duration-200 ${
                    isActive 
                      ? "text-primary scale-110" 
                      : "text-muted-foreground hover:text-white"
                  }`}
                >
                  <Icon className="w-6 h-6" strokeWidth={isActive ? 2.5 : 2} />
                  <span className="text-[10px] font-medium">{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
