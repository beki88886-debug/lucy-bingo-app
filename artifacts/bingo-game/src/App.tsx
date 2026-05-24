import { useEffect } from "react";
import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { useRegisterUser } from "@workspace/api-client-react";
import { useStore } from "@/store";

import { Layout } from "@/components/Layout";
import Home from "@/pages/Home";
import Lobby from "@/pages/Lobby";
import Game from "@/pages/Game";
import Wallet from "@/pages/Wallet";
import Admin from "@/pages/Admin";
import AdminPanel from "@/pages/AdminPanel";
import Referral from "@/pages/Referral";
import Rules from "@/pages/Rules";
import Profile from "@/pages/Profile";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { refetchOnWindowFocus: false, retry: 1 },
  },
});

const MOCK_USER = { id: "123456789", username: "TestPlayer", first_name: "Test" };

function MainApp() {
  const { setUser, setTelegramId, setRegistered } = useStore();
  const registerMutation = useRegisterUser();

  useEffect(() => {
    const tg = (window as any).Telegram?.WebApp;
    if (tg) { tg.ready(); tg.expand(); }
    document.documentElement.classList.add("dark");

    const tgUser = tg?.initDataUnsafe?.user ?? MOCK_USER;

    if (tgUser?.id) {
      const telegramId = String(tgUser.id);
      setTelegramId(telegramId);

      registerMutation.mutate(
        {
          data: {
            telegram_id: telegramId,
            username: tgUser.username || `User${telegramId}`,
            full_name: `${tgUser.first_name || ""} ${tgUser.last_name || ""}`.trim(),
          },
        },
        {
          onSuccess: (res) => {
            setUser(res.user);
            setRegistered(true);
          },
          onError: () => {
            setRegistered(true);
          },
        }
      );
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Layout>
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/room/:roomId" component={Lobby} />
        <Route path="/game/:roundId" component={Game} />
        <Route path="/wallet" component={Wallet} />
        <Route path="/admin" component={Admin} />
        <Route path="/referral" component={Referral} />
        <Route path="/rules" component={Rules} />
        <Route path="/profile" component={Profile} />
        <Route>
          <div className="flex items-center justify-center h-full text-white">
            404 — Page not found
          </div>
        </Route>
      </Switch>
    </Layout>
  );
}

function AppContent() {
  return (
    <Switch>
      {/* Standalone admin panel — completely outside Layout, no Telegram chrome */}
      <Route path="/admin-secure-panel" component={AdminPanel} />

      {/* Regular Telegram mini-app */}
      <Route component={MainApp} />
    </Switch>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
        <AppContent />
      </WouterRouter>
      <Toaster theme="dark" position="top-center" richColors />
    </QueryClientProvider>
  );
}
