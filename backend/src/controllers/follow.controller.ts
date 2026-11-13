import { Response } from "express";
import mongoose from "mongoose";
import { AuthedRequest } from "../middleware/auth.middleware";
import { Follow } from "../models/Follow";
import { User } from "../models/User";
import { broadcastPresence } from "../sockets/presence";

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const searchUsers = async (req: AuthedRequest, res: Response) => {
  const q = req.query.q;
  if (typeof q !== "string" || q.trim().length < 1 || q.length > 30) {
    res.status(400).json({ error: "Query must be 1-30 characters" });
    return;
  }
  const me = req.userId!;

  const users: any[] = await User.find(
    { username: { $regex: escapeRegex(q.trim()), $options: "i" }, _id: { $ne: me } },
    { username: 1 }
  ).limit(20).lean();

  const ids = users.map((u) => u._id.toString());
  const rows = await Follow.find({ followerId: me, followingId: { $in: ids } }).lean();
  const followed = new Set(rows.map((r) => r.followingId));

  res.json({
    users: users.map((u) => ({
      userId: u._id.toString(),
      username: u.username,
      isFollowing: followed.has(u._id.toString()),
    })),
  });
};

export const listFollowing = async (req: AuthedRequest, res: Response) => {
  const rows = await Follow.find({ followerId: req.userId! }).lean();
  const users: any[] = await User.find(
    { _id: { $in: rows.map((r) => r.followingId) } },
    { username: 1 }
  ).lean();
  res.json({ users: users.map((u) => ({ userId: u._id.toString(), username: u.username })) });
};

export const follow = async (req: AuthedRequest, res: Response) => {
  const me = req.userId!;
  const target = req.params.userId;
  if (!mongoose.isValidObjectId(target) || target === me) {
    res.status(400).json({ error: "Invalid user" });
    return;
  }
  if (!(await User.exists({ _id: target }))) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  await Follow.updateOne(
    { followerId: me, followingId: target },
    { $setOnInsert: { createdAt: new Date() } },
    { upsert: true }
  );
  broadcastPresence().catch(() => {});
  res.json({ ok: true });
};

export const unfollow = async (req: AuthedRequest, res: Response) => {
  await Follow.deleteOne({ followerId: req.userId!, followingId: req.params.userId });
  broadcastPresence().catch(() => {});
  res.json({ ok: true });
};