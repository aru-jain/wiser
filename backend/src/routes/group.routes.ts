import { Router } from "express";
import { requireAuth } from "../middleware/auth.middleware";
import { wrap } from "../utils/wrap";
import { createGroup, addMember, leaveGroup } from "../controllers/group.controller";

const router = Router();

router.post("/api/groups",                  requireAuth, wrap(createGroup));
router.post("/api/groups/:id/members",      requireAuth, wrap(addMember));
router.delete("/api/groups/:id/members/me", requireAuth, wrap(leaveGroup));

export default router;