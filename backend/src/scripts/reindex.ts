import "dotenv/config";
import mongoose from "mongoose";
import { ChatMessage } from "../models/ChatMessage";
import { DmMessage } from "../models/DmMessage";
import { MessageEmbedding } from "../models/MessageEmbedding";
import { embed } from "../services/embedding.service";
import { DIMS, MIN_LEN, buildContext } from "../services/messageSearch.service";

type Row = {
  id: string; scope: "group" | "dm"; groupId?: string; senderId: string;
  participants: string[]; text: string; timestamp: Date;
};

// rows must be sorted oldest -> newest
async function indexConversation(rows: Row[], done: Set<string>) {
  const todo = rows
    .map((r, i) => ({
      r,
      ctx: buildContext(rows.slice(Math.max(0, i - 2), i).map((p) => p.text), r.text),
    }))
    .filter(({ r }) => r.text.trim().length >= MIN_LEN && !done.has(r.id));

  for (let i = 0; i < todo.length; i += 64) {
    const batch = todo.slice(i, i + 64);
    const vectors = await embed(batch.map((b) => b.ctx), "document", DIMS);
    await MessageEmbedding.bulkWrite(
      batch.map(({ r }, j) => ({
        updateOne: {
          filter: { messageId: r.id },
          update: {
            $set: {
              messageId: r.id, scope: r.scope, senderId: r.senderId,
              participants: r.participants, text: r.text,
              timestamp: r.timestamp, embedding: vectors[j],
              ...(r.groupId ? { groupId: r.groupId } : {}),
            },
          },
          upsert: true,
        },
      }))
    );
  }
  return todo.length;
}

async function main() {
  await mongoose.connect(process.env.MONGODB_URI || "mongodb://localhost:27017/wiser");

  const done = new Set(
    (await MessageEmbedding.find({}, { messageId: 1 }).lean()).map((d: any) => d.messageId)
  );
  let count = 0;

  const msgs = await ChatMessage.find({ groupId: { $exists: true } }).sort({ timestamp: 1 }).lean();
  const byGroup = new Map<string, Row[]>();
  msgs.forEach((m: any) => {
    if (!byGroup.has(m.groupId)) byGroup.set(m.groupId, []);
    byGroup.get(m.groupId)!.push({
      id: m._id.toString(), scope: "group", groupId: m.groupId, senderId: m.userId,
      participants: [], text: m.text || "", timestamp: m.timestamp,
    });
  });
  for (const rows of byGroup.values()) count += await indexConversation(rows, done);

  const dms = await DmMessage.find().sort({ timestamp: 1 }).lean();
  const byPair = new Map<string, Row[]>();
  dms.forEach((m: any) => {
    const key = m.participants.join("|");
    if (!byPair.has(key)) byPair.set(key, []);
    byPair.get(key)!.push({
      id: m._id.toString(), scope: "dm", senderId: m.from,
      participants: m.participants, text: m.text || "", timestamp: m.timestamp,
    });
  });
  for (const rows of byPair.values()) count += await indexConversation(rows, done);

  console.log(`Indexed ${count} messages`);
  await mongoose.disconnect();
}

main().catch((e) => { console.error(e); process.exit(1); });