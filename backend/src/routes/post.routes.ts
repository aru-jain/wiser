import { Router } from "express";
import { upload } from "../middleware/upload.middleware";
import {
  uploadPost, getPosts, likePost,
  addComment, deletePost, deleteComment,
} from "../controllers/post.controller";
import { requireAuth } from "../middleware/auth.middleware";
import { wrap } from "../utils/wrap";

const router = Router();

router.get("/posts",                     requireAuth, wrap(getPosts));
router.post("/upload",                   upload.single("image"), wrap(uploadPost));
router.post("/like/:id",                 wrap(likePost));
router.post("/comment/:id",              wrap(addComment));
router.delete("/post/:id",               wrap(deletePost));
router.delete("/comment/:postId/:index", wrap(deleteComment));

export default router;