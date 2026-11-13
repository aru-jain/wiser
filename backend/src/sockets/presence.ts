import { Server } from "socket.io";
import { Follow } from "../models/Follow";
import { Group } from "../models/Group";

let io: Server | null = null;
export const initPresence = (server: Server) => { io = server; };

const room = (userId: string) => "user:" + userId;

// Reaches every socket of that user, even on another server instance
export function emitToUser(userId: string, event: string, data: any) {
  io?.to(room(userId)).emit(event, data);
}

// Puts the socket into its user's room (rooms are left automatically on disconnect)
export function addSocket(userId: string, _username: string, socketId: string) {
  io?.in(socketId).socketsJoin(room(userId));
}

// Kept so existing calls still work; nothing to clean up any more
export function removeSocket(_userId: string, _socketId: string) {}

// Each online user gets: (1) the online people THEY follow, (2) online counts for THEIR groups
export async function broadcastPresence() {
  if (!io) return;

  // identity was attached to each socket by the auth middleware
  const sockets = await io.fetchSockets();
  const names = new Map<string, string>();
  sockets.forEach((s) => {
    if (s.data?.userId) names.set(s.data.userId, s.data.username);
  });

  const onlineIds = [...names.keys()];
  if (onlineIds.length === 0) return;
  const online = new Set(onlineIds);

  const [follows, groups] = await Promise.all([
    Follow.find({ followerId: { $in: onlineIds } }).lean(),
    Group.find({ members: { $in: onlineIds } }, { members: 1 }).lean(),
  ]);

  const following = new Map<string, Set<string>>();
  follows.forEach((r) => {
    if (!following.has(r.followerId)) following.set(r.followerId, new Set());
    following.get(r.followerId)!.add(r.followingId);
  });

  const countsByUser = new Map<string, Record<string, number>>();
  groups.forEach((g: any) => {
    const gid = g._id.toString();
    const count = g.members.filter((m: string) => online.has(m)).length;
    g.members.forEach((m: string) => {
      if (!online.has(m)) return;
      if (!countsByUser.has(m)) countsByUser.set(m, {});
      countsByUser.get(m)![gid] = count;
    });
  });

  for (const uid of onlineIds) {
    const mine = following.get(uid);
    const list = onlineIds
      .filter((id) => id !== uid && mine?.has(id))
      .map((id) => ({ userId: id, username: names.get(id) || id }));
    emitToUser(uid, "chat:users", list);
    emitToUser(uid, "groups:online", countsByUser.get(uid) ?? {});
  }
}