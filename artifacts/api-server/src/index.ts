import { createServer } from "http";
import { WebSocketServer } from "ws";
import app from "./app";
import { setupWebSocketServer } from "./lib/gameEngine";

const rawPort = process.env["PORT"];
if (!rawPort) throw new Error("PORT environment variable is required but was not provided.");
const port = Number(rawPort);
if (Number.isNaN(port) || port <= 0) throw new Error(`Invalid PORT value: "${rawPort}"`);

const httpServer = createServer(app);
const wss = new WebSocketServer({ server: httpServer, path: "/ws" });
setupWebSocketServer(wss);

httpServer.listen(port, () => {
  console.log(`Lucy Bingo server listening on port ${port} (HTTP + WS)`);
});
