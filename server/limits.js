import { rateLimit, ipKeyGenerator } from "express-rate-limit";
import { RedisStore } from "rate-limit-redis";
import jwt from "jsonwebtoken";
import { createHash } from "node:crypto";

export function requestIdentity(req) {
  try {
    const token = jwt.verify(
      req.cookies?.acadly_session,
      process.env.JWT_SECRET,
      { issuer: "acadly", audience: "acadly-web", algorithms: ["HS256"] },
    );
    if (typeof token.sub === "string" && /^[a-f0-9]{24}$/i.test(token.sub))
      return `user:${token.sub}`;
  } catch {}
  return `ip:${ipKeyGenerator(req.ip)}`;
}

export function createLimiters(redis) {
  const make = (name, config) =>
    rateLimit({
      standardHeaders: "draft-8",
      legacyHeaders: false,
      message: { message: "Too many requests. Please wait and try again." },
      ...config,
      ...(redis
        ? {
            store: new RedisStore({
              prefix: `acadly:${name}:`,
              sendCommand: (...args) => redis.sendCommand(args),
            }),
          }
        : {}),
    });
  return {
    // Signed-in students have independent buckets even on shared campus Wi-Fi.
    api: make("api", {
      windowMs: 60000,
      keyGenerator: requestIdentity,
      limit: (req) => (requestIdentity(req).startsWith("user:") ? 120 : 12000),
    }),
    // Prevent guessing one account without blocking thousands of distinct students on one network.
    auth: make("auth", {
      windowMs: 15 * 60000,
      limit: 15,
      skipSuccessfulRequests: true,
      keyGenerator: (req) =>
        createHash("sha256")
          .update(
            String(req.body?.email || "invalid")
              .trim()
              .toLowerCase(),
          )
          .digest("hex"),
    }),
    email: make("email", {
      windowMs: 15 * 60000,
      limit: 5,
      keyGenerator: (req) =>
        createHash("sha256")
          .update(
            String(
              req.user?._id ||
                req.body?.email ||
                req.body?.token ||
                ipKeyGenerator(req.ip),
            ),
          )
          .digest("hex"),
    }),
    ai: make("ai", {
      windowMs: 60000,
      limit: 5,
      keyGenerator: (req) => String(req.user._id),
    }),
  };
}

export function aiAdmission(redis) {
  const local = new Map();
  const prune = setInterval(() => {
    const now = Date.now();
    for (const [k, v] of local) if (v.until < now) local.delete(k);
  }, 60000);
  prune.unref();
  const increment = async (key, seconds) => {
    if (redis)
      return Number(
        await redis.eval(
          "local n=redis.call('INCR',KEYS[1]);if n==1 then redis.call('EXPIRE',KEYS[1],ARGV[1]) end;return n",
          { keys: [key], arguments: [String(seconds)] },
        ),
      );
    let v = local.get(key);
    if (!v || v.until < Date.now()) {
      v = { value: 0, until: Date.now() + seconds * 1000 };
      local.set(key, v);
    }
    return ++v.value;
  };
  return async (req, res, next) => {
    const id = String(req.user._id),
      key = `acadly:ai:inflight:${id}`;
    let acquired;
    try {
      if (redis) acquired = await redis.set(key, "busy", { NX: true, EX: 90 });
      else if (!local.get(key) || local.get(key).until < Date.now()) {
        local.set(key, { value: 1, until: Date.now() + 90000 });
        acquired = true;
      }
      if (!acquired)
        return res.status(409).json({
          message: "Your previous AI request is still processing. Please wait.",
        });
      let released = false;
      const release = () => {
        if (released) return;
        released = true;
        if (redis) redis.del(key).catch(() => {});
        else local.delete(key);
      };
      res.once("finish", release);
      const daily = await increment(
        `acadly:ai:daily:${id}:${new Date().toISOString().slice(0, 10)}`,
        86400,
      );
      if (daily > Number(process.env.AI_DAILY_LIMIT || 30))
        return res.status(429).json({
          message:
            "Your daily AI allowance has been reached. Please return tomorrow.",
        });
      const minute = await increment(
        `acadly:ai:minute:${Math.floor(Date.now() / 60000)}`,
        65,
      );
      if (minute > Number(process.env.AI_GLOBAL_RPM || 60))
        return res.status(429).json({
          message: "The study assistant is busy. Please try again in a minute.",
        });
      next();
    } catch {
      res
        .status(503)
        .json({ message: "The study assistant is temporarily unavailable." });
    }
  };
}
