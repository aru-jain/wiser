import rateLimit, { Options } from "express-rate-limit";
import { RedisStore } from "rate-limit-redis";
import { redis } from "../config/redis";

// One place to create limiters. Uses Redis when configured, memory otherwise.
export function limiter(name: string, opts: Partial<Options>) {
  // a local const keeps the null check valid inside the callback below
  const client = redis;

  return rateLimit({
    standardHeaders: true,
    legacyHeaders: false,
    passOnStoreError: true,            // if Redis is down, let requests through
    ...opts,
    ...(client
      ? {
          store: new RedisStore({
            prefix: `rl:${name}:`,
            sendCommand: ((command: string, ...args: string[]) =>
              client.call(command, ...args)) as any,
          }),
        }
      : {}),
  });
}