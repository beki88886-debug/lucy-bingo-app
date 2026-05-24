import { BookOpen, Trophy, Wallet, Users, Phone } from "lucide-react";

const sections = [
  {
    icon: Wallet,
    title: "Wallet System (ዋሌት)",
    color: "text-primary",
    items: [
      "New users get 20 ETB bonus to start playing",
      "Deposit 50+ ETB lifetime to unlock your Real Wallet",
      "Before 50 ETB: winnings go to Bonus Wallet",
      "After 50 ETB: winnings go to Real Wallet (withdrawable)",
      "Minimum deposit: 10 ETB | Minimum withdrawal: 100 ETB",
    ],
  },
  {
    icon: Trophy,
    title: "How to Win (እንዴት ያሸንፋሉ)",
    color: "text-amber-400",
    items: [
      "Each card has a 5×5 grid with numbers B1-15, I16-30, N31-45, G46-60, O61-75",
      "The center (N3) is a FREE space — always marked",
      "Call BINGO when you complete a row, column, or diagonal",
      "15% house cut applies to all prize pools",
      "Auto-mark mode marks numbers automatically as they're called",
    ],
  },
  {
    icon: Users,
    title: "Rooms (ክፍሎች)",
    color: "text-green-400",
    items: [
      "4 bet tables: 10 ETB, 20 ETB, 30 ETB, 50 ETB per card",
      "10 ETB table: max 2 concurrent games",
      "20/30/50 ETB tables: up to 10 concurrent games",
      "Select up to 2 cards per game",
      "Game starts 40 seconds after first player joins",
    ],
  },
  {
    icon: Phone,
    title: "Deposit Methods (ክፍያ)",
    color: "text-blue-400",
    items: [
      "Telebirr: 0921227131 (Bereket)",
      "CBE: 1000215885724 (Bereket)",
      "Paste your SMS confirmation as proof",
      "Deposits reviewed within a few minutes",
      "Support: @AWGEBB on Telegram",
    ],
  },
];

export default function Rules() {
  return (
    <div className="flex-1 p-4 pt-6 flex flex-col gap-5 pb-28">
      <h1 className="text-2xl font-black text-white flex items-center gap-2">
        <BookOpen className="text-primary" /> Rules
        <span className="text-base font-normal text-muted-foreground">(ህጎች)</span>
      </h1>

      {sections.map(({ icon: Icon, title, color, items }) => (
        <div key={title} className="glass-panel p-4 rounded-2xl flex flex-col gap-3">
          <div className={`flex items-center gap-2 font-bold text-sm ${color}`}>
            <Icon className="w-4 h-4" />
            {title}
          </div>
          <ul className="flex flex-col gap-2">
            {items.map((item, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-white/80">
                <span className={`mt-0.5 text-xs ${color} font-bold`}>•</span>
                {item}
              </li>
            ))}
          </ul>
        </div>
      ))}

      <div className="p-4 rounded-2xl border border-primary/30 bg-primary/5 text-center">
        <p className="text-primary font-bold text-sm">Support / ድጋፍ</p>
        <p className="text-white text-lg font-black mt-1">@AWGEBB</p>
        <p className="text-muted-foreground text-xs mt-1">Telegram · Available daily</p>
      </div>
    </div>
  );
}
