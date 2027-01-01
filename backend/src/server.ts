import "dotenv/config";
import express from "express";
import path from "path";
import { createServer } from "http";
import { Server } from "socket.io";

import connectDB      from "./config/db";
import authRoutes     from "./routes/auth.routes";
import postRoutes     from "./routes/post.routes";
import storyRoutes    from "./routes/story.routes";
import chatRoutes     from "./routes/chat.routes";
import searchRoutes   from "./routes/search.routes";
import chatbotRoutes  from "./routes/chatbot.routes";
import followRoutes   from "./routes/follow.routes";
import groupRoutes    from "./routes/group.routes";
import { socketAuth }   from "./sockets/auth";
import { initPresence } from "./sockets/presence";
import { registerChatHandlers } from "./sockets/chat.socket";
import { registerCallHandlers } from "./sockets/call.socket";
import { createAdapter } from "@socket.io/redis-adapter";
import { createAdapterClients } from "./config/redis";


const app        = express();
app.set("trust proxy", 1);   // Render sits behind a proxy; needed for rate limiting
const port       = process.env.PORT || 3000;
const httpServer = createServer(app);
const io         = new Server(httpServer);
// Only needed when you run more than one server instance.
// It costs Redis commands on every emit, so it is off unless you ask for it.
if (process.env.SOCKET_REDIS === "1") {
  const clients = createAdapterClients();
  if (clients) {
    io.adapter(createAdapter(clients.pub, clients.sub));
    console.log("Socket.io Redis adapter enabled");
  } else {
    console.warn("SOCKET_REDIS=1 but REDIS_URL is not set");
  }
}
connectDB();

app.use("/uploads", express.static("uploads"));
app.use(express.static(path.join(__dirname, "../../frontend")));
app.use(express.json());

app.use(authRoutes);
app.use(postRoutes);
app.use(storyRoutes);
app.use(chatRoutes);
app.use(searchRoutes);
app.use(chatbotRoutes);
app.use(followRoutes);
app.use(groupRoutes);

app.get("/", (_req, res) =>
  res.sendFile(path.join(__dirname, "../../frontend/index.html"))
);

initPresence(io);
io.use(socketAuth);

io.on("connection", (socket) => {
  registerChatHandlers(socket);
  registerCallHandlers(socket);
});
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (err?.code === "LIMIT_FILE_SIZE") {
    res.status(413).json({ error: "File too large (max 10 MB)" });
    return;
  }
  console.error(err);
  res.status(500).json({ error: "Server error" });
});

// A bad request must never take the whole server (and every open socket) down
process.on("unhandledRejection", (e) => console.error("unhandledRejection:", e));
httpServer.listen(port, () => console.log(`server running on port ${port}`));