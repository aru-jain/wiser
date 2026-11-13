import { Router } from "express";
import { upload } from "../middleware/upload.middleware";
import { uploadChatFile } from "../controllers/chat.controller";
import { wrap } from "../utils/wrap";
const router = Router();

router.post("/chat-upload", upload.single("file"), wrap(uploadChatFile));

export default router;