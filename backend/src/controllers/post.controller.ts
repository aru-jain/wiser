import { Request, Response } from "express";
import { Post } from "../models/Post";
import { User } from "../models/User";
import mongoose from "mongoose";
import { AuthedRequest } from "../middleware/auth.middleware";
import { Follow } from "../models/Follow";

//const BASE_URL = process.env.BASE_URL || "http://localhost:3000";

export const uploadPost = async (req: any, res: any) => {
  if (!req.file?.cloudUrl)
    return res.status(400).send("Upload an image, audio or video file (max 10 MB)");
  const post = new Post({
    userId:   req.body.userId,
    caption:  req.body.caption,
    imageUrl: req.file.cloudUrl,
  });
  await post.save();
  res.json(post);
};

export const getPosts = async (req: AuthedRequest, res: Response) => {
  const me = req.userId!;

  // authors = you + everyone you follow
  const rows = await Follow.find({ followerId: me }, { followingId: 1 }).lean();
  const authors = [me, ...rows.map((r) => r.followingId)];

  const posts: any[] = await Post.find({ userId: { $in: authors } })
    .sort({ _id: -1 })
    .limit(50)
    .lean();

  // one user lookup for all post authors and commenters (replaces one query per post and comment)
  const ids = new Set<string>();
  posts.forEach((p) => {
    ids.add(p.userId);
    (p.comments ?? []).forEach((c: any) => ids.add(c.userId));
  });

  const users: any[] = await User.find(
    { _id: { $in: [...ids].filter((id) => mongoose.isValidObjectId(id)) } },
    { username: 1 }
  ).lean();
  const names = new Map<string, string>(
    users.map((u) => [u._id.toString(), u.username] as [string, string])
  );

  res.json(
    posts.map((p) => ({
      ...p,
      username: names.get(p.userId) ?? "Unknown",
      comments: (p.comments ?? []).map((c: any) => ({
        text: c.text,
        userId: c.userId,
        username: names.get(c.userId) ?? "Unknown",
      })),
    }))
  );
};

export const likePost = async (req: any, res: any) => {
  const post = await Post.findById(req.params.id);
  const uid  = req.body.userId?.toString();
  if (!post) return res.status(404).send("Post not found");
  if (!uid)  return res.status(400).send("User not provided");

  if (post.likedUsers.includes(uid)) {
    post.likedUsers = post.likedUsers.filter((u: any) => u !== uid);
    post.likes = Math.max((post.likes || 0) - 1, 0);
  } else {
    post.likedUsers.push(uid);
    post.likes = (post.likes || 0) + 1;
  }
  await post.save();
  res.json(post);
};

export const addComment = async (req: any, res: any) => {
  const post = await Post.findById(req.params.id);
  if (!post)             return res.status(404).send("Post not found");
  if (!req.body.comment) return res.status(400).send("Empty comment");
  post.comments.push({ text: req.body.comment, userId: req.body.userId });
  await post.save();
  res.json(post);
};

export const deletePost = async (req: any, res: any) => {
  const post = await Post.findById(req.params.id);
  if (!post)                           return res.status(404).send("Post not found");
  if (post.userId !== req.body.userId) return res.status(403).send("Not allowed");
  await Post.findByIdAndDelete(req.params.id);
  res.send("Post deleted");
};

export const deleteComment = async (req: any, res: any) => {
  const post = await Post.findById(req.params.postId);
  if (!post) return res.status(404).send("Post not found");
  const index   = parseInt(req.params.index);
  const uid     = req.body.userId?.toString();
  if (!uid) return res.status(400).send("User not provided");
  const comment = post.comments[index];
  if (!comment) return res.status(404).send("Comment not found");
  if (comment.userId !== uid && post.userId !== uid)
    return res.status(403).send("Not allowed");
  post.comments.splice(index, 1);
  await post.save();
  res.json(post);
};