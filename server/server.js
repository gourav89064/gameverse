import "dotenv/config";
import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import rateLimit from "express-rate-limit";
import NodeCache from "node-cache";
import dns from "node:dns";
import jwt from "jsonwebtoken";
import http from "node:http";
import { Server } from "socket.io";

import authRoutes from "./routes/auth.js";
import playerRoutes from "./routes/player.js";
import User from "./models/User.js";

// MongoDB DNS
dns.setServers(["8.8.8.8", "1.1.1.1"]);

const app = express();
const httpServer = http.createServer(app);

// Required on Render so rate-limit reads real player IPs
app.set("trust proxy", 1);

const PORT = process.env.PORT || 5000;

if (!process.env.MONGODB_URI || !process.env.JWT_SECRET) {
  console.error("Missing MONGODB_URI or JWT_SECRET.");
  process.exit(1);
}

// Allowed frontend URLs (Vercel + Capacitor Android origins)
const envOrigins = (process.env.CLIENT_URL || "http://localhost:5173")
  .split(",")
  .map((url) => url.trim())
  .filter(Boolean);

const allowedOrigins = Array.from(
  new Set([...envOrigins, "https://localhost", "http://localhost"])
);

// Express configuration
app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);

app.use(express.json({ limit: "1mb" }));

// Lightweight NoSQL injection sanitizer (blocks keys starting with $ or containing .)
function sanitizeObject(obj) {
  if (!obj || typeof obj !== "object") return;
  for (const key of Object.keys(obj)) {
    if (key.startsWith("$") || key.includes(".")) {
      delete obj[key];
    } else if (typeof obj[key] === "object") {
      sanitizeObject(obj[key]);
    }
  }
}

app.use((req, _res, next) => {
  sanitizeObject(req.body);
  sanitizeObject(req.params);
  next();
});

// 30-second in-memory cache for leaderboard GET requests
const apiCache = new NodeCache({ stdTTL: 30 });

function cacheLeaderboard(req, res, next) {
  if (req.method !== "GET" || !req.path.toLowerCase().includes("leaderboard")) {
    return next();
  }

  const cacheKey = req.originalUrl;
  const cached = apiCache.get(cacheKey);
  if (cached) {
    return res.json(cached);
  }

  const originalJson = res.json.bind(res);
  res.json = (body) => {
    if (res.statusCode >= 200 && res.statusCode < 300) {
      apiCache.set(cacheKey, body);
    }
    return originalJson(body);
  };

  next();
}

// Rate limiters
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many login attempts. Please try again in 15 minutes." },
});

const playerLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many requests. Please slow down." },
});

// Authentication routes
app.use("/api/auth", authLimiter, authRoutes);

// Player routes (rate-limited + cached leaderboard)
app.use("/api/player", playerLimiter, cacheLeaderboard, playerRoutes);

// Health check
app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    service: "GameVerse API",
    multiplayer: true,
  });
});

// Socket.IO server
const io = new Server(httpServer, {
  cors: {
    origin: allowedOrigins,
    methods: ["GET", "POST"],
    credentials: true,
  },
});

// Temporary multiplayer room storage
const rooms = new Map();

const validGames = [
  "Tic Tac Toe",
  "Chess Battle",
  "Brain Battle",
  "Rock Paper Scissors",
  "Word Battle",
  "Ludo",
];

function createInitialGameState(gameName) {
  if (gameName === "Tic Tac Toe") return { board: Array(9).fill(null), turn: 0, winner: null };
  if (gameName === "Chess Battle") return { fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", turn: 0, winner: null };
  if (gameName === "Rock Paper Scissors") return { round: 1, scores: [0, 0], choices: {}, result: null, winner: null };
  if (gameName === "Brain Battle") return { index: 0, answers: {}, scores: [0, 0], winner: null };
  if (gameName === "Word Battle") return { index: 0, scores: [0, 0], answer: "", winner: null, turn: 0 };
  return { positions: [0, 0], turn: 0, die: null, winner: null };
}

function generateRoomCode() {
  const characters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

  let code;

  do {
    code = "";

    for (let i = 0; i < 6; i++) {
      code += characters[
        Math.floor(Math.random() * characters.length)
      ];
    }
  } while (rooms.has(code));

  return code;
}

// Authenticate Socket.IO connections
io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token;

    if (!token) {
      return next(new Error("Please log in first."));
    }

    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET
    );

    const user = await User.findById(decoded.id);

    if (!user) {
      return next(new Error("Account not found."));
    }

    socket.user = {
      id: user._id.toString(),
      username: user.username,
    };

    next();
  } catch {
    next(new Error("Authentication failed. Please log in again."));
  }
});

// Multiplayer connection
io.on("connection", (socket) => {
  console.log(`${socket.user.username} connected to GameVerse`);

  // Create room
  socket.on("room:create", (data, callback) => {
    try {
      const gameName = String(data?.gameName || "");

      if (!validGames.includes(gameName)) {
        return callback?.({
          success: false,
          message: "Invalid game.",
        });
      }

      const roomCode = generateRoomCode();

      const room = {
        code: roomCode,
        gameName,
        hostId: socket.user.id,
        players: [
          {
            id: socket.user.id,
            username: socket.user.username,
          },
        ],
        status: "waiting",
        stateVersion: 0,
        chessColors: {},
        gameState: createInitialGameState(gameName),
        createdAt: Date.now(),
      };

      rooms.set(roomCode, room);

      socket.join(roomCode);
      socket.currentRoom = roomCode;

      callback?.({
        success: true,
        room: {
          code: roomCode,
          gameName,
          players: room.players,
          status: room.status,
          hostId: room.hostId,
          gameState: room.gameState,
          chessColors: room.chessColors,
        },
      });

      console.log(`Room ${roomCode} created for ${gameName}`);
    } catch (error) {
      console.error("Room creation error:", error);

      callback?.({
        success: false,
        message: "Could not create room.",
      });
    }
  });

  // Join existing room
  socket.on("room:join", (data, callback) => {
    try {
      const roomCode = String(data?.roomCode || "")
        .trim()
        .toUpperCase();

      const room = rooms.get(roomCode);

      if (!room) {
        return callback?.({
          success: false,
          message: "Room not found.",
        });
      }

      if (room.gameName !== data?.gameName) {
        return callback?.({
          success: false,
          message: "This room belongs to another game.",
        });
      }

      if (room.players.some((p) => p.id === socket.user.id)) {
        return callback?.({
          success: false,
          message: "You are already in this room.",
        });
      }

      const maxPlayers = 2;

      if (room.players.length >= maxPlayers) {
        return callback?.({
          success: false,
          message: "Room is full.",
        });
      }

      room.players.push({
        id: socket.user.id,
        username: socket.user.username,
      });

      socket.join(roomCode);
      socket.currentRoom = roomCode;

      if (room.players.length >= 2) {
        room.status = "ready";
      }

      const roomData = {
        code: room.code,
        gameName: room.gameName,
        players: room.players,
        status: room.status,
        hostId: room.hostId,
        gameState: room.gameState,
        chessColors: room.chessColors,
      };

      io.to(roomCode).emit("room:updated", roomData);

      callback?.({
        success: true,
        room: roomData,
      });

      console.log(
        `${socket.user.username} joined room ${roomCode}`
      );
    } catch (error) {
      console.error("Room joining error:", error);

      callback?.({
        success: false,
        message: "Could not join room.",
      });
    }
  });

  // Start multiplayer game
  socket.on("game:start", (callback) => {
    const roomCode = socket.currentRoom;
    const room = rooms.get(roomCode);

    if (!room) {
      return callback?.({
        success: false,
        message: "Room not found.",
      });
    }

    if (room.hostId !== socket.user.id) {
      return callback?.({
        success: false,
        message: "Only the room host can start the game.",
      });
    }

    if (room.players.length < 2) {
      return callback?.({
        success: false,
        message: "Waiting for another player.",
      });
    }

    room.status = "playing";
    room.gameState = createInitialGameState(room.gameName);
    room.stateVersion = 0;
    room.chessColors = {};

    io.to(roomCode).emit("game:started", {
      roomCode,
      gameName: room.gameName,
      players: room.players,
      gameState: room.gameState,
    });

    callback?.({
      success: true,
      message: "Game started!",
    });
  });

  // Relay bounded game-state actions only between authenticated room members.
  // Individual game clients must still validate/apply their own game rules.
  socket.on("game:action", (action, callback) => {
    const roomCode = socket.currentRoom;
    const room = rooms.get(roomCode);
    if (!room || room.status !== "playing") {
      return callback?.({ success: false, message: "Game is not active." });
    }
    if (!room.players.some((player) => player.id === socket.user.id)) {
      return callback?.({ success: false, message: "You are not in this room." });
    }
    if (!action || typeof action !== "object" || Array.isArray(action)) {
      return callback?.({ success: false, message: "Invalid game action." });
    }
    let serialized;
    try { serialized = JSON.stringify(action); } catch {
      return callback?.({ success: false, message: "Invalid game action." });
    }
    if (serialized.length > 12000) {
      return callback?.({ success: false, message: "Game action is too large." });
    }
    if (!action.state || typeof action.state !== "object" || Array.isArray(action.state)) {
      return callback?.({ success: false, message: "Missing game state." });
    }
    room.stateVersion += 1;
    room.gameState = action.state;
    const event = {
      roomCode,
      gameName: room.gameName,
      version: room.stateVersion,
      playerId: socket.user.id,
      username: socket.user.username,
      state: room.gameState,
    };
    socket.to(roomCode).emit("game:action", event);
    callback?.({ success: true, version: room.stateVersion });
  });

  // Chess colour picks are unique within a room; the other player must pick another.
  socket.on("chess:choose-color", (color, callback) => {
    const room = rooms.get(socket.currentRoom);
    const allowed = ["white", "black"];
    if (!room || room.gameName !== "Chess Battle" || room.status !== "playing") {
      return callback?.({ success: false, message: "Chess room is not active." });
    }
    if (!allowed.includes(color)) {
      return callback?.({ success: false, message: "Choose a supported colour." });
    }
    const otherPick = Object.entries(room.chessColors).find(([id]) => id !== socket.user.id)?.[1];
    if (otherPick === color) {
      return callback?.({ success: false, message: "That colour is already taken." });
    }
    room.chessColors[socket.user.id] = color;
    io.to(room.code).emit("chess:colors", room.chessColors);
    callback?.({ success: true, colors: room.chessColors });
  });

  // Leave room
  socket.on("room:leave", () => {
    leaveRoom(socket);
  });

  // Disconnect
  socket.on("disconnect", () => {
    leaveRoom(socket);

    console.log(
      `${socket.user.username} disconnected from GameVerse`
    );
  });
});

// Room cleanup
function leaveRoom(socket) {
  const roomCode = socket.currentRoom;

  if (!roomCode) return;

  const room = rooms.get(roomCode);

  if (room) {
    room.players = room.players.filter(
      (player) => player.id !== socket.user.id
    );

    socket.leave(roomCode);
    socket.currentRoom = null;

    if (room.players.length === 0) {
      rooms.delete(roomCode);
    } else {
      if (room.hostId === socket.user.id) {
        room.hostId = room.players[0].id;
      }

      room.status = "waiting";

      io.to(roomCode).emit("room:updated", {
        code: room.code,
        gameName: room.gameName,
        players: room.players,
        status: room.status,
        hostId: room.hostId,
        gameState: room.gameState,
        chessColors: room.chessColors,
      });
    }
  }
}

// Error handler
app.use((err, _req, res, _next) => {
  console.error(err);

  res.status(500).json({
    message: "Unexpected server error.",
  });
});

// Start server after MongoDB connection
mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => {
    console.log("MongoDB Connected Successfully!");

    httpServer.listen(PORT, () => {
      console.log(`GameVerse API running on port ${PORT}`);
      console.log("GameVerse Multiplayer Server Ready!");
    });
  })
  .catch((error) => {
    console.error(
      "MongoDB connection failed:",
      error.message
    );

    process.exit(1);
  });