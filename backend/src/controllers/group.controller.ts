import { Response } from "express";
import mongoose from "mongoose";
import { AuthedRequest } from "../middleware/auth.middleware";
import { Group } from "../models/Group";
import { Follow } from "../models/Follow";
import { ChatMessage } from "../models/ChatMessage";
import { MessageEmbedding } from "../models/MessageEmbedding";
import { pushGroupLists } from "../services/group.service";

async function followedSet(me: string, ids: string[]) {
  const rows = await Follow.find({ followerId: me, followingId: { $in: ids } }).lean();
  return new Set(rows.map((r) => r.followingId));
}

export const createGroup = async (req: AuthedRequest, res: Response) => {
  const me = req.userId!;
  const { name, memberIds } = req.body ?? {};

  if (typeof name !== "string" || !name.trim() || name.trim().length > 40) {
    res.status(400).json({ error: "Group name must be 1-40 characters" });
    return;
  }
  if (!Array.isArray(memberIds) || memberIds.length > 50 || memberIds.some((m) => typeof m !== "string")) {
    res.status(400).json({ error: "Invalid members" });
    return;
  }
  const others = [...new Set(memberIds as string[])].filter((id) => id !== me);
  if (others.length < 1) {
    res.status(400).json({ error: "Pick at least one person" });
    return;
  }
  const followed = await followedSet(me, others);
  if (others.some((id) => !followed.has(id))) {
    res.status(403).json({ error: "You can only add people you follow" });
    return;
  }

  const group = await Group.create({ name: name.trim(), ownerId: me, members: [me, ...others] });
  await pushGroupLists(group.members);
  res.status(201).json({ id: group._id.toString() });
};

export const addMember = async (req: AuthedRequest, res: Response) => {
  const me = req.userId!;
  const gid = req.params.id;
  const target = req.body?.userId;

  if (!mongoose.isValidObjectId(gid) || typeof target !== "string" || !mongoose.isValidObjectId(target)) {
    res.status(400).json({ error: "Invalid request" });
    return;
  }
  const group: any = await Group.findById(gid).lean();
  if (!group || !group.members.includes(me)) {
    res.status(404).json({ error: "Group not found" });
    return;
  }
  if (group.ownerId !== me) {
    res.status(403).json({ error: "Only the group owner can add people" });
    return;
  }
  if (group.members.length >= 50) {
    res.status(400).json({ error: "Group is full (50 members)" });
    return;
  }
  if (!(await followedSet(me, [target])).has(target)) {
    res.status(403).json({ error: "You can only add people you follow" });
    return;
  }

  await Group.updateOne({ _id: gid }, { $addToSet: { members: target } });
  await pushGroupLists([...group.members, target]);
  res.json({ ok: true });
};

export const leaveGroup = async (req: AuthedRequest, res: Response) => {
  const me = req.userId!;
  const gid = req.params.id;
  if (!mongoose.isValidObjectId(gid)) {
    res.status(400).json({ error: "Invalid group" });
    return;
  }
  const group: any = await Group.findById(gid).lean();
  if (!group || !group.members.includes(me)) {
    res.status(404).json({ error: "Group not found" });
    return;
  }

  const remaining: string[] = group.members.filter((m: string) => m !== me);
  if (remaining.length === 0) {
    await Group.deleteOne({ _id: gid });
    await ChatMessage.deleteMany({ groupId: gid });
    await MessageEmbedding.deleteMany({ groupId: gid });
  } else {
    const update: any = { $pull: { members: me } };
    if (group.ownerId === me) update.$set = { ownerId: remaining[0] }; // pass ownership on
    await Group.updateOne({ _id: gid }, update);
  }
  await pushGroupLists([...remaining, me]);
  res.json({ ok: true });
};