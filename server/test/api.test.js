import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { encryptMessages, decryptMessages } from "../chat-crypto.js";
import request from "supertest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { createApp } from "../app.js";
import { User, Notification, Conversation, SecurityAudit } from "../models.js";
import { NotificationIngestionService } from "../services/notifications.js";
import { matchesProfile } from "../validation.js";
let mongo, app, alice, bob, subject, log;
const profile = {
  fullName: "Test Student",
  email: "alice@example.test",
  password: "StudyWell123!",
  university: "AKTU",
  course: "B.Tech",
  branch: "Computer Science",
  academicYear: 2,
  semester: 3,
};
before(async () => {
  process.env.JWT_SECRET = "test-secret-at-least-32-characters-long";
  process.env.CHAT_ENCRYPTION_KEY = randomBytes(32).toString("base64");
  process.env.NODE_ENV = "test";
  process.env.GEMINI_API_KEY = "";
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  app = createApp();
  alice = request.agent(app);
  bob = request.agent(app);
});
after(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
});
test("private routes reject unauthenticated requests", async () => {
  await request(app).get("/api/logs").expect(401);
});
test("registration validates inputs and forbids admin role injection", async () => {
  await request(app)
    .post("/api/auth/register")
    .send({ ...profile, role: "admin" })
    .expect(400);
  await request(app)
    .post("/api/auth/register")
    .send({ ...profile, password: "weak" })
    .expect(400);
});
test("registration hashes passwords and sets an HttpOnly session", async () => {
  const r = await alice.post("/api/auth/register").send(profile).expect(201);
  assert.equal(r.body.role, "student");
  assert.equal(r.body.passwordHash, undefined);
  assert.match(r.headers["set-cookie"][0], /HttpOnly/);
  const db = await User.findOne({ email: profile.email }).select(
    "+passwordHash",
  );
  assert.notEqual(db.passwordHash, profile.password);
  await bob
    .post("/api/auth/register")
    .send({ ...profile, email: "bob@example.test" })
    .expect(201);
});
test("duplicate accounts and incorrect passwords fail", async () => {
  await request(app).post("/api/auth/register").send(profile).expect(409);
  await request(app)
    .post("/api/auth/login")
    .send({ email: profile.email, password: "incorrect" })
    .expect(401);
});
test('personal export requires login and never exposes another account or authentication secrets',async()=>{
 await request(app).get('/api/account/export').expect(401);
 const r=await bob.get('/api/account/export').buffer(true).parse((res,done)=>{
  let text='';res.setEncoding('utf8');res.on('data',chunk=>text+=chunk);res.on('end',()=>done(null,text));res.on('error',done);
 }).expect(200);
 r.text=r.body;
 const records=r.text.trim().split('\n').map(line=>JSON.parse(line));
 assert.equal(records[0].data.format,'acadly-personal-export');
 assert.equal(records.find(r=>r.type==='profile').data.email,'bob@example.test');
 assert.equal(r.text.includes('alice@example.test'),false);
 assert.equal(r.text.includes('passwordHash'),false);
 assert.equal(r.text.includes('sessionVersion'),false);
});
test("subjects and topics persist with strict ownership", async () => {
  const r = await alice
    .post("/api/subjects")
    .send({ name: "Algorithms", color: "#9981ba" })
    .expect(201);
  subject = r.body;
  await bob
    .post(`/api/subjects/${subject._id}/topics`)
    .send({ title: "Recursion" })
    .expect(404);
  await alice
    .post(`/api/subjects/${subject._id}/topics`)
    .send({ title: "Recursion" })
    .expect(200);
  const subjects = await alice.get("/api/subjects").expect(200);
  assert.equal(subjects.body[0].topics[0].title, "Recursion");
  await bob.delete(`/api/subjects/${subject._id}`).expect(404);
});
test("study logs validate, persist, edit, and remain private", async () => {
  const body = {
    subject: subject._id,
    topic: "Recursion",
    date: "2026-01-01",
    duration: 45,
    notes: "Base cases",
    status: "In progress",
  };
  await alice
    .post("/api/logs")
    .send({ ...body, duration: -1 })
    .expect(400);
  await alice
    .post("/api/logs")
    .send({ ...body, date: "2099-01-01" })
    .expect(400);
  await bob.post("/api/logs").send(body).expect(404);
  log = (await alice.post("/api/logs").send(body).expect(201)).body;
  await bob.put(`/api/logs/${log._id}`).send(body).expect(404);
  await alice
    .put(`/api/logs/${log._id}`)
    .send({ ...body, duration: 90 })
    .expect(200);
  assert.equal((await alice.get("/api/logs")).body[0].duration, 90);
  assert.equal((await bob.get("/api/logs")).body.length, 0);
});
test("notification matching uses the actual saved academic profile", async () => {
  const base = {
    university: "AKTU",
    title: "Verified test notice",
    body: "Testing matching",
    category: "Examination",
    publishedAt: new Date(),
    sourceName: "AKTU",
    sourceUrl: "https://aktu.ac.in/",
    courses: ["B.Tech"],
    branches: ["Computer Science"],
    semesters: [3],
  };
  await Notification.create(base);
  await Notification.create({ ...base, branches: ["Mechanical Engineering"] });
  assert.equal((await alice.get("/api/notifications")).body.length, 1);
  const { email, password, ...update } = profile;
  await alice
    .put("/api/me")
    .send({ ...update, branch: "Civil Engineering" })
    .expect(200);
  assert.equal((await alice.get("/api/notifications")).body.length, 0);
  await alice.put("/api/me").send(update).expect(200);
});
test("read state and bookmarks persist", async () => {
  const n = (await alice.get("/api/notifications")).body[0];
  await alice
    .patch(`/api/notifications/${n._id}/state`)
    .send({ read: true, bookmarked: true })
    .expect(200);
  const u = (await alice.get("/api/me")).body;
  assert.ok(u.readNotifications.includes(n._id));
  assert.ok(u.bookmarks.includes(n._id));
});
test("student cannot enter admin routes or set role through profile", async () => {
  await alice.get("/api/admin/notifications").expect(403);
  const { email, password, ...p } = profile;
  await alice
    .put("/api/me")
    .send({ ...p, role: "admin" })
    .expect(400);
});
test("unconfigured Gemini reports unavailability without fabricated answers", async () => {
  const r = await alice
    .post("/api/chat")
    .send({ message: "Explain recursion" })
    .expect(503);
  assert.match(r.body.message, /not connected/);
});
test("malformed identifiers and untrusted request origins are rejected", async () => {
  await alice.delete("/api/logs/not-an-id").expect(400);
  await alice
    .post("/api/subjects")
    .set("Origin", "https://evil.example")
    .send({ name: "Bad" })
    .expect(403);
});
test("deleting a subject removes its study records", async () => {
  await alice.delete(`/api/subjects/${subject._id}`).expect(204);
  assert.equal((await alice.get("/api/logs")).body.length, 0);
});
test("logout revokes the JWT even if its cookie is replayed", async () => {
  const r = await request(app)
    .post("/api/auth/login")
    .send({ email: profile.email, password: profile.password })
    .expect(200);
  const cookie = r.headers["set-cookie"][0].split(";")[0];
  await request(app).post("/api/auth/logout").set("Cookie", cookie).expect(204);
  await request(app).get("/api/me").set("Cookie", cookie).expect(401);
});
test("profile matcher keeps general notices and rejects another university", () => {
  assert.equal(matchesProfile({ university: "AKTU" }, profile), true);
  assert.equal(matchesProfile({ university: "Other" }, profile), false);
  assert.equal(
    matchesProfile({ university: "AKTU", academicYears: [1] }, profile),
    false,
  );
});
test("multi-byte passwords cannot exceed bcrypt byte limits", async () => {
  await request(app)
    .post("/api/auth/register")
    .send({
      ...profile,
      email: "unicode@example.test",
      password: "🌱".repeat(25),
    })
    .expect(400);
});
test("authorized administrators can create, edit and delete official notices", async () => {
  await User.updateOne(
    { email: "bob@example.test" },
    { $set: { role: "admin" } },
  );
  const base = {
    title: "Official notice for test",
    body: "A verified source is required for all notices.",
    category: "Examination",
    publishedAt: new Date().toISOString(),
    sourceName: "AKTU",
    sourceUrl: "https://aktu.ac.in/",
    sample: false,
  };
  await bob
    .post("/api/admin/notifications")
    .send({ ...base, sourceUrl: "https://evil.example/" })
    .expect(400);
  const n = (await bob.post("/api/admin/notifications").send(base).expect(201))
    .body;
  await bob
    .put(`/api/admin/notifications/${n._id}`)
    .send({ ...base, category: "Results" })
    .expect(200);
  assert.equal((await Notification.findById(n._id)).category, "Results");
  await bob.delete(`/api/admin/notifications/${n._id}`).expect(204);
  assert.equal(await Notification.findById(n._id), null);
});
test("ingestion adapters validate official sources and upsert stable source IDs", async () => {
  const notice = {
    id: "123",
    title: "Adapter test notification",
    body: "Test-only content from a permitted adapter.",
    category: "Academic calendar",
    publishedAt: new Date().toISOString(),
    sourceName: "AKTU",
    sourceUrl: "https://aktu.ac.in/",
  };
  const service = new NotificationIngestionService([
    { id: "official-test", fetch: async () => [notice] },
  ]);
  await service.sync();
  await service.sync();
  assert.equal(
    await Notification.countDocuments({ externalId: "official-test:123" }),
    1,
  );
  assert.equal(
    (await Notification.findOne({ externalId: "official-test:123" })).sample,
    false,
  );
  await assert.rejects(
    new NotificationIngestionService([
      {
        id: "bad",
        fetch: async () => [{ ...notice, sourceUrl: "https://example.com/" }],
      },
    ]).sync(),
  );
});
test("Gemini transport includes academic context and persists provider replies (mock provider)", async () => {
  process.env.GEMINI_API_KEY = "test-key-never-transmitted";
  const originalFetch = globalThis.fetch;
  let captured;
  globalThis.fetch = async (url, options) => {
    captured = { url, options };
    return {
      ok: true,
      json: async () => ({
        candidates: [
          { content: { parts: [{ text: "A base case stops recursion." }] } },
        ],
      }),
    };
  };
  try {
    const r = await bob
      .post("/api/chat")
      .send({ message: "Explain a recursive base case" })
      .expect(200);
    assert.equal(r.body.reply, "A base case stops recursion.");
    const body = JSON.parse(captured.options.body);
    assert.match(body.systemInstruction.parts[0].text, /Computer Science/);
    assert.match(body.systemInstruction.parts[0].text, /"academicYear":2/);
    assert.match(body.systemInstruction.parts[0].text, /"semester":3/);
    assert.equal(body.systemInstruction.parts[0].text.includes('bob@example.test'),false);
    assert.equal(
      body.contents.at(-1).parts[0].text,
      "Explain a recursive base case",
    );
    assert.equal(
      captured.options.headers["x-goog-api-key"],
      "test-key-never-transmitted",
    );
    assert.equal((await bob.get("/api/chat")).body.length, 2);
    const {email,password,...academicProfile}=profile;
    await bob.put('/api/me').send({...academicProfile,academicYear:3,semester:5}).expect(200);
    await bob.post('/api/chat').send({message:'Which semester am I in now?'}).expect(200);
    const updatedPrompt=JSON.parse(captured.options.body).systemInstruction.parts[0].text;
    assert.match(updatedPrompt,/"academicYear":3/);
    assert.match(updatedPrompt,/"semester":5/);
    assert.doesNotMatch(updatedPrompt,/"semester":3/);
    await bob.put('/api/me').send(academicProfile).expect(200);
    const raw = await Conversation.findOne({
      owner: (await User.findOne({ email: "bob@example.test" }))._id,
    }).lean();
    assert.equal(raw.messages, undefined);
    assert.ok(raw.encryptedHistory.ciphertext);
    assert.equal(
      JSON.stringify(raw).includes("A base case stops recursion."),
      false,
    );
    await bob.delete("/api/chat").expect(204);
    assert.equal((await bob.get("/api/chat")).body.length, 0);
  } finally {
    globalThis.fetch = originalFetch;
    process.env.GEMINI_API_KEY = "";
  }
});
test('offline recovery codes require reauthentication, rotate, work once and revoke sessions',async()=>{
 const student=request.agent(app),account={...profile,email:'recovery@example.test'};
 await student.post('/api/auth/register').send(account).expect(201);
 await student.post('/api/auth/recovery-code').send({password:'wrong-password'}).expect(403);
 const first=await student.post('/api/auth/recovery-code').send({password:profile.password}).expect(200);
 const second=await student.post('/api/auth/recovery-code').send({password:profile.password}).expect(200);
 assert.notEqual(first.body.code,second.body.code);
 const raw=await User.findOne({email:account.email}).select('+recoveryCodeHash');
 assert.notEqual(raw.recoveryCodeHash,second.body.code);
 assert.equal((await student.get('/api/me')).body.recoveryCodeHash,undefined);
 const reset={email:account.email,password:'ChangedStudyPassword123!',code:first.body.code};
 await request(app).post('/api/auth/recover-password').send(reset).expect(400);
 reset.code=second.body.code;
 await request(app).post('/api/auth/recover-password').send(reset).expect(200);
 await student.get('/api/me').expect(401);
 await request(app).post('/api/auth/recover-password').send(reset).expect(400);
 await student.post('/api/auth/login').send({email:account.email,password:reset.password}).expect(200);
});
test("chat encryption rejects tampering and cross-student ciphertext reuse", () => {
  const encrypted = encryptMessages("student-a", [
    { role: "user", text: "Private academic question" },
  ]);
  assert.equal(
    decryptMessages("student-a", encrypted)[0].text,
    "Private academic question",
  );
  assert.throws(() => decryptMessages("student-b", encrypted));
  assert.throws(() =>
    decryptMessages("student-a", {
      ...encrypted,
      tag: randomBytes(16).toString("base64"),
    }),
  );
  assert.notEqual(
    encrypted.ciphertext,
    encryptMessages("student-a", [
      { role: "user", text: "Private academic question" },
    ]).ciphertext,
  );
});
test("security review requires a separate role, reauthentication and a logged incident", async () => {
  const target = await User.findOne({ email: profile.email });
  await Conversation.create({
    owner: target._id,
    encryptedHistory: encryptMessages(target._id, [
      { role: "user", text: "Private incident test" },
    ]),
  });
  const review = {
    email: profile.email,
    password: profile.password,
    incidentId: "SEC-001",
    reason: "Investigate a reported account compromise.",
  };
  await bob.post("/api/security/chat-review").send(review).expect(403);
  await User.updateOne(
    { email: "bob@example.test" },
    { $set: { role: "security" } },
  );
  await bob
    .post("/api/security/chat-review")
    .send({ ...review, reason: "short" })
    .expect(400);
  await bob
    .post("/api/security/chat-review")
    .send({ ...review, password: "wrong" })
    .expect(403);
  const result = await bob
    .post("/api/security/chat-review")
    .send(review)
    .expect(200);
  assert.equal(result.body.messages[0].text, "Private incident test");
  assert.ok(result.body.auditId);
  assert.equal(
    await SecurityAudit.countDocuments({ incidentId: "SEC-001" }),
    2,
  );
  await request(app)
    .post("/api/auth/login")
    .send({ email: profile.email, password: profile.password })
    .expect(200);
  const student = request.agent(app);
  await student
    .post("/api/auth/login")
    .send({ email: profile.email, password: profile.password });
  await student.get("/api/security/audit").expect(403);
});
test("paged records retain complete study totals and CSV export", async () => {
  const s = await bob
    .post("/api/subjects")
    .send({ name: "Pagination subject" })
    .expect(201);
  const id = (await User.findOne({ email: "bob@example.test" }))._id;
  const { StudyLog } = await import("../models.js");
  await StudyLog.insertMany(
    Array.from({ length: 120 }, (_, i) => ({
      owner: id,
      subject: s.body._id,
      topic: "Topic " + i,
      date: "2026-01-01",
      duration: 10,
      notes: i === 0 ? "=malicious-formula" : "",
      status: "Completed",
    })),
  );
  const page = await bob.get("/api/logs?page=2&limit=50").expect(200);
  assert.equal(page.body.length, 50);
  assert.equal(page.headers["x-total-count"], "120");
  const summary = (await bob.get("/api/study-summary")).body;
  assert.equal(summary.sessions, 120);
  assert.equal(summary.minutes, 1200);
  const csv = await bob.get("/api/logs/export").expect(200);
  assert.equal(csv.text.split("\r\n").filter(Boolean).length, 121);
  assert.ok(csv.text.includes("'=malicious-formula"));
  await bob.get("/api/logs?limit=999999").expect(400);
});
test("personal plans and notice action lists persist and enforce ownership", async () => {
  await User.updateOne(
    { email: "bob@example.test" },
    { $set: { role: "owner" } },
  );
  const plan = await bob
    .post("/api/learning/plans")
    .send({
      goal: "Catch up on algorithms",
      kind: "catch-up",
      minutesPerDay: 60,
      days: 3,
      missedDays: 5,
    })
    .expect(201);
  const task = plan.body.days[0].tasks[0];
  assert.ok(task.title);
  assert.equal(plan.body.kind, "catch-up");
  await bob
    .patch(`/api/learning/plans/${plan.body._id}/tasks/${task._id}`)
    .send({ done: true })
    .expect(200);
  const student = request.agent(app);
  await student
    .post("/api/auth/login")
    .send({ email: profile.email, password: profile.password });
  await student
    .patch(`/api/learning/plans/${plan.body._id}/tasks/${task._id}`)
    .send({ done: false })
    .expect(404);
  const notice = await Notification.create({
    title: "Action list test notice",
    body: "Test-only instructions",
    university: "AKTU",
    courses: [],
    branches: [],
    academicYears: [],
    semesters: [],
    publishedAt: new Date(),
    sourceUrl: "https://aktu.ac.in/",
    actionSteps: ["Review the source", "Prepare the stated document"],
    requiredDocuments: ["Enrollment record"],
  });
  const action = await bob
    .post("/api/learning/notice-actions/" + notice._id)
    .expect(201);
  assert.equal(action.body.steps.length, 2);
  await bob.post("/api/learning/notice-actions/" + notice._id).expect(201);
  const { NoticeAction } = await import("../learning-models.js");
  assert.equal(await NoticeAction.countDocuments({ notice: notice._id }), 1);
  await student
    .patch(
      `/api/learning/notice-actions/${action.body._id}/steps/${action.body.steps[0]._id}`,
    )
    .send({ done: true })
    .expect(404);
});
test("only academic admins may approve official academic sources", async () => {
  const student = request.agent(app);
  await student
    .post("/api/auth/login")
    .send({ email: profile.email, password: profile.password });
  const resource = {
    title: "Reviewed syllabus excerpt",
    content:
      "A test-only excerpt covering algorithms, graph traversal and binary search trees. This is synthetic test content.",
    sourceUrl: "https://aktu.ac.in/syllabus.html",
    university: "AKTU",
  };
  await student.post("/api/learning/resources").send(resource).expect(403);
  await bob
    .post("/api/learning/resources")
    .send({ ...resource, sourceUrl: "https://evil.example/syllabus" })
    .expect(400);
  const result = await bob
    .post("/api/learning/resources")
    .send(resource)
    .expect(201);
  assert.equal(
    (await student.get("/api/learning/resources")).body[0]._id,
    result.body._id,
  );
  await student
    .delete("/api/learning/resources/" + result.body._id)
    .expect(403);
});

test("verification and reset tokens are hashed, single-use, and reset revokes sessions (mock email provider)", async () => {
  const oldFetch = globalThis.fetch,
    oldKey = process.env.RESEND_API_KEY,
    oldFrom = process.env.EMAIL_FROM,
    oldUrl = process.env.PUBLIC_APP_URL;
  let sent;
  process.env.RESEND_API_KEY = "mock-mail-key";
  process.env.EMAIL_FROM = "Acadly Tests <test@example.test>";
  process.env.PUBLIC_APP_URL = "https://acadly.example.test";
  globalThis.fetch = async (url, options) => {
    assert.equal(url, "https://api.resend.com/emails");
    sent = JSON.parse(options.body);
    return { ok: true };
  };
  try {
    const student = request.agent(app);
    await student
      .post("/api/auth/login")
      .send({ email: profile.email, password: profile.password })
      .expect(200);
    await student.post("/api/auth/resend-verification").expect(202);
    const verifyToken = new URL(
      sent.text.match(/https:\/\/[^\s]+/)[0],
    ).searchParams.get("token");
    const record = await User.findOne({ email: profile.email }).select(
      "+verificationTokenHash",
    );
    assert.notEqual(record.verificationTokenHash, verifyToken);
    assert.equal(record.verificationTokenHash.length, 64);
    await student
      .post("/api/auth/verify-email")
      .send({ token: verifyToken })
      .expect(200);
    await student
      .post("/api/auth/verify-email")
      .send({ token: verifyToken })
      .expect(400);
    assert.equal((await student.get("/api/me")).body.emailVerified, true);
    assert.equal(
      (await student.get("/api/me")).body.verificationTokenHash,
      undefined,
    );
    await request(app)
      .post("/api/auth/forgot-password")
      .send({ email: profile.email })
      .expect(202);
    const resetToken = new URL(
      sent.text.match(/https:\/\/[^\s]+/)[0],
    ).searchParams.get("token");
    const password = "NewStrong-OnlyForTests-123!";
    await request(app)
      .post("/api/auth/reset-password")
      .send({ token: resetToken, password })
      .expect(200);
    await student.get("/api/me").expect(401);
    await request(app)
      .post("/api/auth/reset-password")
      .send({ token: resetToken, password })
      .expect(400);
    await request(app)
      .post("/api/auth/login")
      .send({ email: profile.email, password })
      .expect(200);
  } finally {
    globalThis.fetch = oldFetch;
    if (oldKey === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = oldKey;
    if (oldFrom === undefined) delete process.env.EMAIL_FROM;
    else process.env.EMAIL_FROM = oldFrom;
    if (oldUrl === undefined) delete process.env.PUBLIC_APP_URL;
    else process.env.PUBLIC_APP_URL = oldUrl;
  }
});
