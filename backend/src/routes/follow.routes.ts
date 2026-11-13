import { Router } from "express";
import rateLimit from "express-rate-limit";
import { requireAuth, AuthedRequest } from "../middleware/auth.middleware";
import { wrap } from "../utils/wrap";
import { searchUsers, listFollowing, follow, unfollow } from "../controllers/follow.controller";

const router = Router();

const limiter = rateLimit({
  windowMs: 60_000,
  limit: 60,
  keyGenerator: (req) => (req as AuthedRequest).userId ?? "anon",
});

router.get("/api/users/search",    requireAuth, limiter, wrap(searchUsers));
router.get("/api/follow/following", requireAuth, wrap(listFollowing));
router.post("/api/follow/:userId",  requireAuth, wrap(follow));
router.delete("/api/follow/:userId", requireAuth, wrap(unfollow));

export default router;