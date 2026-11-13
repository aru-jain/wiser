import Redis, { RedisOptions } from "ioredis";

const url = process.env.REDIS_URL;

console.log(url ? "Redis enabled" : "Redis not configured (running without it)");

const onError = (name: string) => (e: Error) => console.error(`redis(${name}):`, e.message);

function connect(name: string, opts: RedisOptions = {}): Redis | null {
  if (!url) return null;
  const client = new Redis(url, opts);
  client.on("error", onError(name));       // without a listener, ioredis would crash on errors
  return client;
}

// cache + rate limiting. Fails fast, so a Redis outage never makes requests slow.
export const redis = connect("cache", { maxRetriesPerRequest: 1, commandTimeout: 1500 });

// Socket.io's adapter needs its own publisher and subscriber connections.
export function createAdapterClients() {
  const pub = connect("pub");
  const sub = connect("sub");
  return pub && sub ? { pub, sub } : null;
}