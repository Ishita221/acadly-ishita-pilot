import {prepareDatabase} from "./prepare-database.js";
import { startUniversitySync } from "./services/sync.js";
import { RealtimeHub } from "./realtime.js";
import "dotenv/config";
import mongoose from "mongoose";
import crypto from "node:crypto";
import { createApp } from "./app.js";
import { seedSamples } from "./services/notifications.js";
import { connectDatabase } from "./database.js";
import { validateChatKeys } from "./chat-crypto.js";
import { createClient } from "redis";
import { readFile, writeFile, mkdir } from "node:fs/promises";
if (process.env.NODE_ENV === "production") {
  for (const key of [
    "JWT_SECRET",
    "CHAT_ENCRYPTION_KEY",
    "REDIS_URL",
    "MONGODB_URI",
    "GEMINI_API_KEY",

  ])
    if (!process.env[key]?.trim())
      throw Error("Missing production setting: " + key);
  if(process.env.PILOT_MODE!=="true"&&(!process.env.RESEND_API_KEY||!process.env.EMAIL_FROM))throw Error("Transactional email must be configured for public production rollout");
  const origin =
    process.env.PUBLIC_APP_URL ||
    process.env.RENDER_EXTERNAL_URL ||
    process.env.CLIENT_ORIGIN?.split(",")[0];
  if (!origin || new URL(origin).protocol !== "https:")
    throw Error("An HTTPS public app origin is required");
}
if (!process.env.JWT_SECRET) {
  if (process.env.NODE_ENV === "production")
    throw Error("JWT_SECRET is required");
  process.env.JWT_SECRET = crypto.randomBytes(48).toString("hex");
  console.warn(
    "Development session secret generated; sessions expire on restart.",
  );
}
if (process.env.JWT_SECRET.length < 32)
  throw Error("JWT_SECRET must have at least 32 characters");
if (!process.env.CHAT_ENCRYPTION_KEY) {
  if (process.env.NODE_ENV === "production")
    throw Error("CHAT_ENCRYPTION_KEY is required");
  await mkdir(".data", { recursive: true });
  try {
    process.env.CHAT_ENCRYPTION_KEY = (
      await readFile(".data/chat-encryption.key", "utf8")
    ).trim();
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
    const key = crypto.randomBytes(32).toString("base64");
    await writeFile(".data/chat-encryption.key", key, {
      flag: "wx",
      mode: 0o600,
    });
    process.env.CHAT_ENCRYPTION_KEY = key;
  }
}
validateChatKeys();
let redis;
if (process.env.REDIS_URL) {
  redis = createClient({
    url: process.env.REDIS_URL,
    disableOfflineQueue: true,
    socket: {
      connectTimeout: 5000,
      reconnectStrategy: (attempt) => Math.min(attempt * 200, 3000),
    },
  });
  redis.on("error", () => console.error("Shared rate-limit store unavailable"));
  await redis.connect();
} else if (process.env.NODE_ENV === "production")
  throw Error("REDIS_URL is required for production rate limits");
let mongo;
if (process.env.NODE_ENV !== "production" && process.env.DEV_MONGO === "true") {
  const { MongoMemoryServer } = await import("mongodb-memory-server");
  const { mkdir } = await import("node:fs/promises");
  await mkdir(".data/mongo", { recursive: true });
  mongo = await MongoMemoryServer.create({
    instance: { dbPath: ".data/mongo", storageEngine: "wiredTiger" },
  });
  await connectDatabase(mongo.getUri(), { dbName: "acadly" });
} else {
  if (!process.env.MONGODB_URI)
    throw Error("Set MONGODB_URI or DEV_MONGO=true for development");
  await connectDatabase(process.env.MONGODB_URI);
}
if (
  process.env.NODE_ENV !== "production" ||
  process.env.SEED_SAMPLE_NOTICES === "true"
)
  await seedSamples();
if(process.env.AUTO_PREPARE_DATABASE==="true")await prepareDatabase();
const hub = await new RealtimeHub({ redis }).start();
const app = createApp({ redis, hub });
const server = app.listen(
  process.env.PORT || 4000,
  process.env.NODE_ENV === "production" ? "0.0.0.0" : "127.0.0.1",
  () =>
    console.log(
      `Acadly API ready on http://127.0.0.1:${process.env.PORT || 4000}`,
    ),
);
const stopSync = await startUniversitySync({ redis, hub });
for (const signal of ["SIGTERM", "SIGINT"])
  process.on(signal, async () => {
    stopSync();
    app.locals.draining = true;
    const drained = new Promise((resolve) => server.close(resolve));
    await hub.close();
    const timeout = setTimeout(() => server.closeAllConnections(), 45000);
    timeout.unref();
    await drained;
    clearTimeout(timeout);
    await mongoose.disconnect();
    if (redis) await redis.quit();
    if (mongo) await mongo.stop({ doCleanup: false });
    process.exit(0);
  });
