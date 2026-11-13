import { KnowledgeChunk } from "../models/KnowledgeChunk";
import { embed } from "./embedding.service";
import { createHash } from "crypto";
import { cacheGet, cacheSet } from "./cache.services";

type Chunk = { source: string; text: string; embedding: number[] };
type Turn  = { role: "user" | "assistant"; content: string };

let cache: Chunk[] | null = null;

async function loadChunks(): Promise<Chunk[]> {
  if (!cache) cache = (await KnowledgeChunk.find().lean()) as unknown as Chunk[];
  return cache;
}

function similarity(a: number[], b: number[]): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return sum;
}

async function retrieve(question: string, k = 4) {
  const chunks = await loadChunks();
  const [q] = await embed([question], "query");
  return chunks
    .map((c) => ({ ...c, score: similarity(q, c.embedding) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
    .filter((c) => c.score > 0.3); // tune this threshold
}

 async function generateAnswer(question: string, history: Turn[] = []) {
  const top = await retrieve(question);

  if (top.length === 0) {
    return {
      answer: "I couldn't find that in the Wiser help docs. Try rephrasing your question.",
      sources: [] as string[],
    };
  }

  const context = top.map((c, i) => `[${i + 1}] (${c.source})\n${c.text}`).join("\n\n");

  const safeHistory = history
    .filter((t) => (t.role === "user" || t.role === "assistant") && typeof t.content === "string")
    .slice(-6);

  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
    },
    body: JSON.stringify({
      model: process.env.GROQ_MODEL || "llama-3.3-70b-versatile",
      max_tokens: 500,
      messages: [
        {
          role: "system",
          content:
            "You are the help assistant for Wiser, a student social and chat platform. " +
            "Answer ONLY using the context below. If the answer is not in the context, " +
            "say you don't know. Keep answers short and use numbered steps for how-to questions.\n\n" +
            `<context>\n${context}\n</context>`,
        },
        ...safeHistory,
        { role: "user", content: question },
      ],
    }),
  });
  if (!res.ok) throw new Error(`Groq failed: ${res.status} ${await res.text()}`);

  const json = (await res.json()) as { choices: { message: { content: string } }[] };
  const text = json.choices[0]?.message?.content ?? "";

  return { answer: text, sources: [...new Set(top.map((c) => c.source))] };
}
// Only first questions (no chat history) are cached: the answer then depends on the question alone.
export async function answer(question: string, history: Turn[] = []) {
  const key =
    history.length === 0
      ? "bot:" + createHash("sha1")
          .update(question.trim().toLowerCase().replace(/\s+/g, " "))
          .digest("hex")
      : null;

  if (key) {
    const hit = await cacheGet<{ answer: string; sources: string[] }>(key);
    if (hit) return hit;
  }

  const result = await generateAnswer(question, history);
  if (key && result.sources.length > 0) await cacheSet(key, result, 3600);   // 1 hour
  return result;
}