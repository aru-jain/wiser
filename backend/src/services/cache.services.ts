import { redis } from "../config/redis";

// Every function fails quietly, so a Redis problem can never break a request.

export async function cacheGet<T>(key: string): Promise<T | null> {
  if (!redis) return null;
  try {
    const v = await redis.get(key);
    return v ? (JSON.parse(v) as T) : null;
  } catch { return null; }
}

export async function cacheSet(key: string, value: unknown, ttlSeconds: number) {
  if (!redis) return;
  try { await redis.set(key, JSON.stringify(value), "EX", ttlSeconds); } catch {}
}

export async function cacheClearPrefix(prefix: string) {
  if (!redis) return;
  try {
    const stream = redis.scanStream({ match: prefix + "*", count: 100 });
    for await (const keys of stream as AsyncIterable<string[]>) {
      if (keys.length) await redis.unlink(...keys);
    }
  } catch {}
}