import { Router } from "express";
import { upload } from "../middleware/upload.middleware";
import {
  uploadStory, getStories, viewStory, deleteStory,
} from "../controllers/story.controller";
import { wrap } from "../utils/wrap";
const router = Router();

router.post("/story",          upload.single("media"), wrap(uploadStory));
router.get("/stories",         wrap(getStories));
router.post("/story/view/:id", wrap(viewStory));
router.delete("/story/:id",    wrap(deleteStory));

export default router;