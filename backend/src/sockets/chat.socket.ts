import { Socket } from "socket.io";
import mongoose from "mongoose";
import { ChatMessage } from "../models/ChatMessage";
import { DmMessage } from "../models/DmMessage";
import { Group } from "../models/Group";
import { User } from "../models/User";
import { indexMessage, removeFromIndex } from "../services/messageSearch.service";
import { groupsFor } from "../services/group.service";
import { addSocket, removeSocket, emitToUser, broadcastPresence } from "./presence";
import { readCursor, sliceCursorPage } from "../utils/cursor";

const HISTORY_PAGE = 30;
const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : undefined);
// only http(s) or same-site /uploads paths: blocks javascript: URLs
const safeUrl = (v: unknown) => {
  const u = str(v, 500);
  return u && (/^https?:\/\//i.test(u) || u.startsWith("/uploads/")) ? u : undefined;
};
const isId = (v: unknown): v is string => typeof v === "string" && mongoose.isValidObjectId(v);
const log = (tag: string) => (e: any) => console.error(tag, e?.message ?? e);

export function registerChatHandlers(socket: Socket) {
  const me: string = socket.data.userId;
  const myName: string = socket.data.username;

  addSocket(me, myName, socket.id);
  broadcastPresence().catch(log("presence:"));
  groupsFor(me).then((g) => socket.emit("groups:list", g)).catch(log("groups:"));

  // returns the group only if `me` is a member of it
  const memberOf = async (groupId: unknown): Promise<any> =>
    isId(groupId) ? Group.findOne({ _id: groupId, members: me }).lean() : null;

  const attachment = (p: any) => {
    const out: any = {};
    const url = safeUrl(p?.fileUrl);       if (url) out.fileUrl = url;
    const mt  = str(p?.mimeType, 100);     if (mt)  out.mimeType = mt;
    const on  = str(p?.originalName, 200); if (on)  out.originalName = on;
    return out;
  };

  const groupPayload = (m: any, username: string) => ({
    _id: m._id.toString(), groupId: m.groupId, userId: m.userId, username,
    text: m.text, fileUrl: m.fileUrl ?? null, mimeType: m.mimeType ?? null,
    originalName: m.originalName ?? null, timestamp: m.timestamp,
  });

  const dmPayload = (m: any) => ({
    _id: m._id.toString(), from: m.from, to: m.to, text: m.text,
    fileUrl: m.fileUrl ?? null, mimeType: m.mimeType ?? null,
    originalName: m.originalName ?? null, timestamp: m.timestamp,
  });

  // ── Groups ────────────────────────────────────────────────────────────────
    socket.on("group:history", async (p: any) => {
    try {
      const group = await memberOf(p?.groupId);
      if (!group) return;

      const before = readCursor(p?.before);
      if (before === null) return;                       // malformed cursor: ignore

      const filter: any = { groupId: p.groupId };
      if (before) filter._id = { $lt: before };

      const found: any[] = await ChatMessage.find(filter)
        .sort({ _id: -1 }).limit(HISTORY_PAGE + 1).lean();
      const { data: rows, hasMore } = sliceCursorPage(found, HISTORY_PAGE);

      const ids = [...new Set(rows.map((m) => m.userId))];
      const users: any[] = await User.find({ _id: { $in: ids } }, { username: 1 }).lean();
      const names = new Map<string, string>(
        users.map((u) => [u._id.toString(), u.username] as [string, string])
      );

      socket.emit("group:history", {
        groupId: p.groupId,
        older: before !== undefined,                     // true = this is an "older messages" page
        hasMore,
        messages: rows.reverse().map((m) => groupPayload(m, names.get(m.userId) ?? "Unknown")),
      });
    } catch (e) { log("group:history")(e); }
  });

  socket.on("group:message", async (p: any) => {
    try {
      const group = await memberOf(p?.groupId);
      if (!group) return;

      const text = (str(p.text, 1000) ?? "").trim();
      const att = attachment(p);
      if (!text && !att.fileUrl) return;

      const msg: any = await ChatMessage.create({ groupId: p.groupId, userId: me, text, ...att });
      const payload = groupPayload(msg, myName);
      group.members.forEach((m: string) => emitToUser(m, "group:message", payload));

      indexMessage({
        id: msg._id.toString(), scope: "group", groupId: p.groupId, senderId: me,
        text: msg.text, timestamp: msg.timestamp,
      }).catch(log("index failed:"));
    } catch (e) { log("group:message")(e); }
  });

  socket.on("group:delete", async (p: any) => {
    try {
      const group = await memberOf(p?.groupId);
      if (!group || !isId(p.msgId)) return;

      const msg: any = await ChatMessage.findOne({ _id: p.msgId, groupId: p.groupId, userId: me });
      if (!msg) return;

      await ChatMessage.deleteOne({ _id: msg._id });
      removeFromIndex(p.msgId).catch(log("unindex failed:"));
      group.members.forEach((m: string) =>
        emitToUser(m, "chat:deleted", { msgId: p.msgId, scope: "group", groupId: p.groupId })
      );
    } catch (e) { log("group:delete")(e); }
  });

  // ── Direct messages ───────────────────────────────────────────────────────
    socket.on("chat:dm:history", async (p: any) => {
    try {
      const peer = p?.with;
      if (!isId(peer)) return;

      const before = readCursor(p?.before);
      if (before === null) return;

      const filter: any = { participants: [me, peer].sort() };
      if (before) filter._id = { $lt: before };

      const found: any[] = await DmMessage.find(filter)
        .sort({ _id: -1 }).limit(HISTORY_PAGE + 1).lean();
      const { data: rows, hasMore } = sliceCursorPage(found, HISTORY_PAGE);

      socket.emit("chat:dm:history", {
        with: peer,
        older: before !== undefined,
        hasMore,
        messages: rows.reverse().map(dmPayload),
      });
    } catch (e) { log("dm:history")(e); }
  });

  socket.on("chat:dm", async (p: any) => {
    try {
      const to = p?.to;
      if (!isId(to) || to === me || !(await User.exists({ _id: to }))) return;

      const text = (str(p.text, 1000) ?? "").trim();
      const att = attachment(p);
      if (!text && !att.fileUrl) return;

      const participants = [me, to].sort();
      const msg: any = await DmMessage.create({ from: me, to, participants, text, ...att });
      const payload = dmPayload(msg);
      emitToUser(to, "chat:dm", payload);
      emitToUser(me, "chat:dm", payload);

      indexMessage({
        id: msg._id.toString(), scope: "dm", senderId: me, participants,
        text: msg.text, timestamp: msg.timestamp,
      }).catch(log("index failed:"));
    } catch (e) { log("chat:dm")(e); }
  });

  socket.on("chat:dm:delete", async (p: any) => {
    try {
      if (!isId(p?.msgId)) return;
      const msg: any = await DmMessage.findOne({ _id: p.msgId, from: me });
      if (!msg) return;

      await DmMessage.deleteOne({ _id: msg._id });
      removeFromIndex(p.msgId).catch(log("unindex failed:"));
      for (const uid of [msg.from, msg.to]) {
        emitToUser(uid, "chat:deleted", {
          msgId: p.msgId, scope: "dm", peer: uid === msg.from ? msg.to : msg.from,
        });
      }
    } catch (e) { log("dm:delete")(e); }
  });

  socket.on("disconnect", () => {
    removeSocket(me, socket.id);
    broadcastPresence().catch(log("presence:"));
  });
}