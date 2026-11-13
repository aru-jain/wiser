import { Router } from "express";
import rateLimit from "express-rate-limit";
import { requireAuth, AuthedRequest } from "../middleware/auth.middleware";
import { searchConversations } from "../controllers/search.controller";

const router = Router();

// each search costs one embedding call, so limit per user
const limiter = rateLimit({
  windowMs: 60_000,
  limit: 20,
  keyGenerator: (req) => (req as AuthedRequest).userId ?? "anon",
});

router.post("/api/search/messages", requireAuth, limiter, searchConversations);

export default router;