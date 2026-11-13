import "dotenv/config";
import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import { KnowledgeChunk } from "../models/KnowledgeChunk";
import { embed } from "../services/embedding.service";
import { cacheClearPrefix } from "../services/cache.services";
import { redis } from "../config/redis";

const dir = path.join(__dirname, "../../knowledge"); // dist/scripts -> backend/knowledge

// one chunk per "## " section
const chunkMarkdown = (text: string) =>
  text.split(/\n(?=## )/).map((s) => s.trim()).filter((s) => s.length > 30);

async function main() {
  await mongoose.connect(process.env.MONGODB_URI || "mongodb://localhost:27017/wiser");
  await KnowledgeChunk.deleteMany({});
  await cacheClearPrefix("bot:");

  const items: { source: string; text: string }[] = [];
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith(".md"))) {
    const raw = fs.readFileSync(path.join(dir, file), "utf8");
    chunkMarkdown(raw).forEach((text) => items.push({ source: file, text }));
  }

  for (let i = 0; i < items.length; i += 64) {
    const batch = items.slice(i, i + 64);
    const vectors = await embed(batch.map((b) => b.text), "document");
    await KnowledgeChunk.insertMany(batch.map((b, j) => ({ ...b, embedding: vectors[j] })));
  }

  console.log(`Ingested ${items.length} chunks`);
  await mongoose.disconnect();
}

main().catch((e) => { console.error(e); process.exit(1); });