import { Group } from "../models/Group";
import { User } from "../models/User";
import { emitToUser, broadcastPresence } from "../sockets/presence";

export async function describeGroups(groups: any[]) {
  const ids = new Set<string>();
  groups.forEach((g) => g.members.forEach((m: string) => ids.add(m)));

  const users = await User.find({ _id: { $in: [...ids] } }, { username: 1 }).lean();
  const names = new Map<string, string>();
  users.forEach((u: any) => names.set(u._id.toString(), u.username));

  return groups.map((g) => ({
    id: g._id.toString(),
    name: g.name,
    ownerId: g.ownerId,
    members: g.members.map((m: string) => ({ userId: m, username: names.get(m) ?? "Unknown" })),
  }));
}

export async function groupsFor(userId: string) {
  const groups = await Group.find({ members: userId }).sort({ createdAt: 1 }).lean();
  return describeGroups(groups);
}

// tell these users their group list changed
export async function pushGroupLists(userIds: string[]) {
  for (const uid of new Set(userIds)) {
    emitToUser(uid, "groups:list", await groupsFor(uid));
  }
  broadcastPresence().catch(() => {});
}