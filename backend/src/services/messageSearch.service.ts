import mongoose from "mongoose";
import { ChatMessage } from "../models/ChatMessage";
import { DmMessage } from "../models/DmMessage";
import { Group } from "../models/Group";
import { MessageEmbedding } from "../models/MessageEmbedding";
import { User } from "../models/User";
import { embed } from "./embedding.service";

export const DIMS = 256;          // ignored by the local model; kept so reindex.ts still imports it
export const MIN_LEN = 4;
const MIN_SCORE = 0.35;           // keep whatever value you tuned
const MAX_CANDIDATES = 3000;

export const buildContext = (prev: string[], text: string) =>
  [...prev, text].map((t) => t?.trim()).filter(Boolean).join("\n").slice(-1000);

function dot(a: number[], b: number[]) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

export interface IndexInput {
  id: string;
  scope: "group" | "dm";
  groupId?: string;
  senderId: string;
  participants?: string[];
  text: string;
  timestamp: Date;
}

export async function indexMessage(m: IndexInput) {
  const text = m.text?.trim();
  if (!text || text.length < MIN_LEN) return;

  const prev: any[] =
    m.scope === "group"
      ? await ChatMessage.find({ groupId: m.groupId, timestamp: { $lt: m.timestamp } })
          .sort({ timestamp: -1 }).limit(2).lean()
      : await DmMessage.find({ participants: m.participants, timestamp: { $lt: m.timestamp } })
          .sort({ timestamp: -1 }).limit(2).lean();

  const context = buildContext(prev.reverse().map((p) => p.text), text);
  const [embedding] = await embed([context], "document", DIMS);

  await MessageEmbedding.updateOne(
    { messageId: m.id },
    {
      $set: {
        messageId: m.id, scope: m.scope, senderId: m.senderId,
        participants: m.participants ?? [], text, timestamp: m.timestamp, embedding,
        ...(m.groupId ? { groupId: m.groupId } : {}),
      },
    },
    { upsert: true }
  );
}

export async function removeFromIndex(messageId: string) {
  await MessageEmbedding.deleteOne({ messageId });
}

export async function searchMessages(
  userId: string,
  query: string,
  opts: { conversation?: string; limit: number }
) {
  const myGroups = (await Group.find({ members: userId }, { _id: 1 }).lean())
    .map((g: any) => g._id.toString());

  // ACCESS CONTROL: only groups you are in now, and DMs you are part of
  let filter: any;
  if (opts.conversation?.startsWith("group:")) {
    const gid = opts.conversation.slice(6);
    if (!myGroups.includes(gid)) return [];
    filter = { scope: "group", groupId: gid };
  } else if (opts.conversation) {
    filter = { scope: "dm", participants: { $all: [userId, opts.conversation] } };
  } else {
    filter = {
      $or: [
        { scope: "group", groupId: { $in: myGroups } },
        { scope: "dm", participants: userId },
      ],
    };
  }

  const candidates: any[] = await MessageEmbedding.find(filter)
    .sort({ timestamp: -1 }).limit(MAX_CANDIDATES).lean();
  if (candidates.length === 0) return [];

  const [q] = await embed([query], "query", DIMS);

  const top = candidates
    .map((c) => ({ c, score: dot(q, c.embedding) }))
    .filter((r) => r.score >= MIN_SCORE)
    .sort((a, b) => b.score - a.score)
    .slice(0, opts.limit);

  const userIds = new Set<string>();
  const groupIds = new Set<string>();
  top.forEach(({ c }) => {
    userIds.add(c.senderId);
    c.participants.forEach((p: string) => userIds.add(p));
    if (c.groupId) groupIds.add(c.groupId);
  });

  const users: any[] = await User.find(
    { _id: { $in: [...userIds].filter((id) => mongoose.isValidObjectId(id)) } },
    { username: 1 }
  ).lean();
  const groups: any[] = await Group.find({ _id: { $in: [...groupIds] } }, { name: 1 }).lean();

  const names = new Map<string, string>();
  users.forEach((u) => names.set(u._id.toString(), u.username));
  const groupNames = new Map<string, string>();
  groups.forEach((g) => groupNames.set(g._id.toString(), g.name));

  return top.map(({ c, score }) => {
    const peerId = c.scope === "dm"
      ? c.participants.find((p: string) => p !== userId) ?? userId
      : undefined;
    return {
      messageId: c.messageId,
      scope: c.scope,
      text: c.text,
      timestamp: c.timestamp,
      senderId: c.senderId,
      senderName: c.senderId === userId ? "You" : names.get(c.senderId) ?? "Unknown",
      groupId: c.groupId,
      groupName: c.groupId ? groupNames.get(c.groupId) : undefined,
      peerId,
      peerName: peerId ? names.get(peerId) ?? "Unknown" : undefined,
      score: Math.round(score * 100) / 100,
    };
  });
}