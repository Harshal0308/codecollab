import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import cors from "cors";
import dotenv from "dotenv";
import { fileURLToPath } from "url";

import { connectToDatabase } from "./config/db.js";
import authRoutes from "./routes/auth.js";
import roomRoutes from "./routes/rooms.js";
import codeRoutes from "./routes/code.js";
import executeRoutes from "./routes/execute.js";
import { registerSocketHandlers } from "./sockets/index.js";

dotenv.config({ path: fileURLToPath(new URL("./.env", import.meta.url)) });

const PORT = parseInt(process.env.PORT || "4000", 10);

const envOrigins = (process.env.ALLOWED_ORIGINS || "")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

const allowedOrigins = Array.from(
  new Set([
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:8080",
    "http://127.0.0.1:8080",
    ...envOrigins,
  ])
);

const allowTunnelOrigins = process.env.ALLOW_TUNNEL_ORIGINS === "true";

function checkOrigin(origin, callback) {
  if (!origin || allowedOrigins.includes(origin)) {
    return callback(null, true);
  }
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) {
    return callback(null, true);
  }
  if (
    allowTunnelOrigins &&
    (/^https:\/\/[a-z0-9.-]+\.(loca\.lt|trycloudflare\.com|devtunnels\.ms|ngrok-free\.app|ngrok-free\.dev|ngrok\.io|lhr\.life|serveo\.net|onrender\.com)$/i.test(
      origin
    ) ||
      /^http:\/\/(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)[\d.]+(:\d+)?$/i.test(
        origin
      ))
  ) {
    return callback(null, true);
  }
  return callback(new Error(`Origin not allowed by CORS: ${origin}`));
}

const app = express();
const server = createServer(app);

app.use(
  cors({
    origin: checkOrigin,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  })
);
app.use(express.json({ limit: "2mb" }));

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use("/api/auth", authRoutes);
app.use("/api/rooms", roomRoutes);
app.use("/api", codeRoutes);
app.use("/api/execute", executeRoutes);

const io = new Server(server, {
  cors: {
    origin: checkOrigin,
    methods: ["GET", "POST"],
    credentials: true,
  },
});

registerSocketHandlers(io);

server.listen(PORT, () => {
  console.log(`Backend server running on http://localhost:${PORT}`);
});

connectToDatabase()
  .then(() => {
    console.log("Connected to MongoDB");
  })
  .catch((err) => {
    console.error("Initial MongoDB connection warning:", err.message);
  });
