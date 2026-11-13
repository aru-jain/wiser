import { Router } from "express";
import rateLimit from "express-rate-limit";
import { askChatbot } from "../controllers/chatbot.controller";
import { wrap } from "../utils/wrap";

const router = Router();

// each question costs one Groq call, so cap it per visitor
const chatbotLimiter = rateLimit({
  windowMs: 60_000,        // 1 minute
  limit: 15,               // 15 questions per minute per IP
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many questions. Please wait a moment." },
});

router.post("/api/chatbot", chatbotLimiter, wrap(askChatbot));

export default router;