import { Router } from "express";
import rateLimit from "express-rate-limit";
import { wrap } from "../utils/wrap";
import { signup, login, googleLogin, authConfig } from "../controllers/auth.controller";

const router = Router();

// slows down password guessing (per IP; raise it if a whole campus shares one address)
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 50 });

router.post("/signup",          authLimiter, wrap(signup));
router.post("/login",           authLimiter, wrap(login));
router.post("/api/auth/google", authLimiter, wrap(googleLogin));
router.get("/api/auth/config",  authConfig);

export default router;