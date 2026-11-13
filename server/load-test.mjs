// An isolated local capacity check. Never connects to the production database or Gemini.
import { performance } from "node:perf_hooks";
import { randomBytes } from "node:crypto";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import { MongoMemoryServer } from "mongodb-memory-server";
import { createApp } from "./app.js";
import { User, Subject, StudyLog, Notification } from "./models.js";
import { connectDatabase } from "./database.js";
const registered = Number(process.env.LOAD_REGISTERED || 3000),
  concurrency = Number(process.env.LOAD_CONCURRENCY || 100),
  duration = Number(process.env.LOAD_SECONDS || 15);
if (
  !Number.isInteger(registered) ||
  registered < 1 ||
  registered > 20000 ||
  !Number.isInteger(concurrency) ||
  concurrency < 1 ||
  concurrency > Math.min(registered, 2000) ||
  duration < 5 ||
  duration > 600
)
  throw Error("Invalid isolated load-test configuration");
process.env.NODE_ENV = "test";
process.env.JWT_SECRET = randomBytes(48).toString("hex");
process.env.GEMINI_API_KEY = "";
process.env.CHAT_ENCRYPTION_KEY = randomBytes(32).toString("base64");
const mongo = await MongoMemoryServer.create();
let server;
try {
  await connectDatabase(mongo.getUri());
  await Promise.all([
    User.init(),
    Subject.init(),
    StudyLog.init(),
    Notification.init(),
  ]);
  const users = Array.from({ length: registered }, (_, i) => ({
    _id: new mongoose.Types.ObjectId(),
    fullName: "Synthetic Load Student " + i,
    email: `load-${i}@example.test`,
    passwordHash: "load-test-only-not-a-login-hash",
    university: "AKTU",
    course: "B.Tech",
    branch: "Computer Science",
    academicYear: 2,
    semester: 3,
    role: "student",
    sessionVersion: 0,
    readNotifications: [],
    bookmarks: [],
  }));
  await User.insertMany(users);
  const subjects = users.map((u) => ({
    _id: new mongoose.Types.ObjectId(),
    owner: u._id,
    name: "Synthetic algorithms",
    color: "#9981ba",
    topics: [],
  }));
  await Subject.insertMany(subjects);
  for (let offset = 0; offset < registered; offset += 200) {
    await StudyLog.insertMany(
      subjects.slice(offset, offset + 200).flatMap((s) =>
        Array.from({ length: 20 }, (_, i) => ({
          owner: s.owner,
          subject: s._id,
          topic: "Synthetic topic " + i,
          date: "2026-11-01",
          duration: 25,
          notes: "Synthetic isolated test data",
          status: "Completed",
        })),
      ),
    );
  }
  await Notification.insertMany(
    Array.from({ length: 100 }, (_, i) => ({
      title: "Synthetic test notice " + i,
      body: "Synthetic load test content, never published.",
      university: "AKTU",
      category: "General",
      courses: [],
      branches: [],
      academicYears: [],
      semesters: [],
      publishedAt: new Date(),
      sample: true,
    })),
  );
  server = createApp().listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const times = [],
    status = {};
  let requests = 0;
  const deadline = Date.now() + duration * 1000;
  const started = performance.now();
  await Promise.all(
    users.slice(0, concurrency).map(async (user) => {
      const cookie =
        "acadly_session=" +
        jwt.sign({ sub: String(user._id), v: 0 }, process.env.JWT_SECRET, {
          expiresIn: "1h",
          issuer: "acadly",
          audience: "acadly-web",
        });
      do {
        for (const endpoint of [
          "/api/me",
          "/api/logs?limit=20",
          "/api/study-summary",
          "/api/notifications?limit=20",
        ]) {
          const before = performance.now();
          try {
            const response = await fetch(base + endpoint, {
              headers: { Cookie: cookie },
              signal: AbortSignal.timeout(15000),
            });
            await response.arrayBuffer();
            status[response.status] = (status[response.status] || 0) + 1;
          } catch {
            status.network = (status.network || 0) + 1;
          }
          times.push(performance.now() - before);
          requests++;
        }
        await new Promise((resolve) => setTimeout(resolve, 2000));
      } while (Date.now() < deadline);
    }),
  );
  times.sort((a, b) => a - b);
  const percentile = (p) =>
    Math.round(
      times[Math.min(times.length - 1, Math.floor(times.length * p))] || 0,
    );
  const errors = Object.entries(status)
    .filter(([key]) => key !== "200")
    .reduce((s, [, n]) => s + n, 0);
  const result = {
    scope:
      "isolated localhost; excludes public network, Redis, Gemini and login bursts",
    registeredFixture: registered,
    virtualUsers: concurrency,
    requests,
    elapsedSeconds: Math.round((performance.now() - started) / 1000),
    requestsPerSecond: Math.round(
      requests / ((performance.now() - started) / 1000),
    ),
    p50ms: percentile(0.5),
    p95ms: percentile(0.95),
    p99ms: percentile(0.99),
    errors,
    status,
    passed: errors / requests < 0.01 && percentile(0.95) < 2000,
  };
  console.log(JSON.stringify(result, null, 2));
  if (!result.passed) process.exitCode = 1;
} finally {
  if (server) await new Promise((resolve) => server.close(resolve));
  await mongoose.disconnect();
  await mongo.stop();
}
