require('dotenv').config();
const express = require('express');
const http = require('http');
const db = require('./db');
const cors = require('cors');
const path = require('path');
const socketio = require('socket.io');
const { verifyToken } = require("./tokens");
const logError = require("./logError");

// IMPORT ROUTES
const authRoutes = require('./routes/authRoutes');
const sessionRoutes = require('./routes/sessionRoutes');
const messageRoutes = require('./routes/messageRoutes');
const resourceRoutes = require('./routes/resourceRoutes');
const settingsRoutes = require("./routes/settingsRoutes");
const pomodoroRoutes = require("./routes/pomodoroRoutes");
const userRoutes = require("./routes/userRoutes");
const taskRoutes = require("./routes/taskRoutes");

const app = express();
const server = http.createServer(app);
const io = socketio(server, { cors: { origin: "*" } });

app.use(cors());
app.use(express.json({ limit: "15mb" }));

app.get("/", (req, res) => {
  res.send("StudySpace backend running");
});

app.use('/uploads', express.static(path.join(__dirname, 'uploads'), {
  setHeaders(res) {
    res.setHeader("Content-Disposition", "attachment");
    res.setHeader("X-Content-Type-Options", "nosniff");
  }
}));

app.set("io", io);

app.use('/api/auth', authRoutes);
app.use('/api/sessions', sessionRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/resources', resourceRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/pomodoro', pomodoroRoutes);
app.use('/api/user', userRoutes);
app.use('/api/tasks', taskRoutes);

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  const status = err.status === 400 || err.status === 413 ? err.status : 500;
  if (status === 500) logError("Request failed", err);
  res.status(status).json({ message: status === 500 ? "Request failed" : "Invalid request body" });
});

io.use((socket, next) => {
  try {
    socket.user = verifyToken(socket.handshake.auth?.token);
    next();
  } catch {
    next(new Error("Invalid token"));
  }
});

function canAccessRoom(userId, roomId) {
  if (typeof roomId !== "string") return false;
  if (roomId.startsWith("dm:")) {
    const parts = roomId.split(":");
    return parts.length === 3 && (userId === parts[1] || userId === parts[2]);
  }
  return roomId.startsWith("session:");
}

io.on("connection", (socket) => {
  const { id, email, exp } = socket.user;
  const expiration = setTimeout(() => socket.disconnect(true), Math.max(0, exp * 1000 - Date.now()));
  socket.on("disconnect", () => clearTimeout(expiration));
  socket.join(`user:${id}`);

  socket.on("joinRoom", (payload) => {
    const roomId = payload?.roomId;
    if (canAccessRoom(id, roomId)) socket.join(roomId);
  });

  socket.on("leaveRoom", (payload) => {
    const roomId = payload?.roomId;
    if (canAccessRoom(id, roomId)) socket.leave(roomId);
  });

  socket.on("typing", (payload) => {
    const { roomId, isTyping } = payload ?? {};
    if (!canAccessRoom(id, roomId) || !socket.rooms.has(roomId) || typeof isTyping !== "boolean") return;
    socket.to(roomId).emit("typing", { user: roomId.startsWith("dm:") ? id : email, isTyping, roomId });
  });
});

// SERVER
const PORT = process.env.PORT || 5000;
db.initialize()
  .then(() => {
    console.log("PostgreSQL connected");
    server.listen(PORT, () => console.log(`Server listening on ${PORT}`));
  })
  .catch(async (err) => {
    logError("PostgreSQL startup failed", err);
    process.exitCode = 1;
    await db.close();
  });
