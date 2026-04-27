// app.js

const express = require("express");
const path = require("path");
const cors = require("cors");
const { createServer } = require("http");
const { Server: SocketServer } = require("socket.io");
const jwt = require("jsonwebtoken");
const Route = require("./routes/index");
const swaggerUi = require("swagger-ui-express");
const YAML = require("yamljs");
require("dotenv").config();

const app = express();
const httpServer = createServer(app);
const io = new SocketServer(httpServer, {
  cors: { origin: "*" }
});

app.use(express.json());
app.use(cors());

// ✅ Swagger 문서 라우팅
// const swaggerDocument = YAML.load(path.join(__dirname, "docs/swagger/merged.yaml"));
// app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerDocument));
// Static files (JavaScript, images, etc.)
app.use(express.static(path.join(__dirname, "../../front-end/build")));

// Specific route for your API
app.use("/api", Route);

// Socket.io JWT 인증 미들웨어
io.use((socket, next) => {
  const token = socket.handshake.auth.token;
  if (!token) {
    return next(new Error("No token provided"));
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    socket.userId = decoded.user_id;
    socket.userRole = decoded.role;

    // Role 3, 4만 허용
    if (socket.userRole !== 3 && socket.userRole !== 4) {
      return next(new Error("Insufficient role"));
    }

    next();
  } catch (err) {
    next(new Error("Invalid token"));
  }
});

// Socket.io 연결 처리
io.on("connection", (socket) => {
  const userId = socket.userId;
  const room = `user_${userId}`;

  socket.join(room);
  console.log(`User ${userId} connected to room ${room}`);

  socket.on("disconnect", () => {
    console.log(`User ${userId} disconnected`);
  });
});

// io를 app에 attach (다른 라우트에서 접근 가능)
app.io = io;

// 크론 작업 초기화
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const { initJobs } = require('./jobs');
initJobs(io, prisma);

// Route for serving React app
app.get("*", function (req, res) {
  res.sendFile(path.join(__dirname, "../../front-end/build/index.html"));
});

// 서버 시작
const PORT = 5000;
httpServer.listen(PORT, () => {
  console.log(`Server is listening on port ${PORT}`);
});

module.exports = app;
