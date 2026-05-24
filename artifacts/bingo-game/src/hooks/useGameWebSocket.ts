import { useEffect, useRef, useState, useCallback } from 'react';
import { useStore } from '../store';
import { toast } from 'sonner';

export type WSMessage =
  | { type: 'room_state'; takenCards: Record<string, string>; timer: number | null }
  | { type: 'room_update'; players: number; timer: number | null }
  | { type: 'card_taken'; cardId: number; userId: string }
  | { type: 'card_released'; cardId: number; userId: string }
  | { type: 'card_take_error'; cardId: number; message: string }
  | { type: 'ball_called'; number: number; letter: string; history: number[] }
  | { type: 'game_over'; winnerId: string; winnerUsername: string; prize: number; message: string }
  | { type: 'game_start'; roundId: string; pot: number; betAmount: number; playerCount: number }
  | { type: 'timer_start'; seconds: number }
  | { type: 'timer_update'; seconds: number }
  | { type: 'room_reset'; message: string }
  | { type: 'redirect_lobby'; roomId: string }
  | { type: 'bingo_invalid'; message: string };

export function useGameWebSocket(roomIdOrRoundId?: string, isLobby: boolean = true) {
  const [connected, setConnected] = useState(false);
  const [lastMessage, setLastMessage] = useState<WSMessage | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const telegramId = useStore((s) => s.telegramId);
  const reconnectRef = useRef<NodeJS.Timeout | null>(null);

  const connect = useCallback(() => {
    if (!telegramId || !roomIdOrRoundId) return;
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.host;
    const wsUrl = `${protocol}//${host}/ws?userId=${encodeURIComponent(telegramId)}`;

    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
      if (isLobby) {
        ws.send(JSON.stringify({ type: 'join_room', roomId: roomIdOrRoundId, userId: telegramId }));
      } else {
        ws.send(JSON.stringify({ type: 'join_game', roundId: roomIdOrRoundId, userId: telegramId }));
      }
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data) as WSMessage;
        setLastMessage(data);

        // Show toast for errors automatically
        if (data.type === 'card_take_error') toast.error(data.message);
        if (data.type === 'room_reset') toast.info(data.message);
        if (data.type === 'bingo_invalid') toast.error(data.message);
      } catch (err) {
        console.error('Failed to parse WS message', err);
      }
    };

    ws.onclose = () => {
      setConnected(false);
      // Auto-reconnect after 3s
      reconnectRef.current = setTimeout(connect, 3000);
    };

    ws.onerror = () => {
      ws.close();
    };
  }, [telegramId, roomIdOrRoundId, isLobby]);

  useEffect(() => {
    connect();
    return () => {
      if (reconnectRef.current) clearTimeout(reconnectRef.current);
      if (wsRef.current) {
        wsRef.current.onclose = null; // prevent reconnect on unmount
        wsRef.current.close();
      }
    };
  }, [connect]);

  const sendMessage = useCallback((msg: object) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ ...msg, userId: telegramId }));
    } else {
      toast.error('ግንኙነት ተቋርጧል — Reconnecting...');
    }
  }, [telegramId]);

  return { connected, lastMessage, sendMessage };
}
