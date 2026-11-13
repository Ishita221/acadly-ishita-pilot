import { Router } from "express";
import { z } from "zod";
import { auth, admin } from "./auth.js";
import { validate, noticeSchema, matchesProfile } from "./validation.js";
import { noticeFilter, escapeRegex } from "./queries.js";
import { Subject, StudyLog, Notification } from "./models.js";
import {
  AcademicResource,
  StudyPlan,
  NoticeAction,
} from "./learning-models.js";
import { buildPlan, dateKey } from "./planner.js";
const resourceSchema = z
  .object({
    title: z.string().trim().min(5).max(200),
    content: z.string().trim().min(50).max(30000),
    sourceUrl: noticeSchema.shape.sourceUrl,
    university: z.string().max(150).default("AKTU"),
    courses: z.array(z.string().max(80)).max(20).default([]),
    branches: z.array(z.string().max(100)).max(30).default([]),
    academicYears: z.array(z.number().int().min(1).max(6)).default([]),
    semesters: z.array(z.number().int().min(1).max(12)).default([]),
  })
  .strict();
export function learningRoutes() {
  const router = Router();
  router.use(auth);
  router.get("/resources", async (req, res) => {
    const q = String(req.query.q || "").slice(0, 100);
    const filter = noticeFilter(req.user);
    if (q)
      filter.$and.push({
        $or: [
          { title: { $regex: escapeRegex(q), $options: "i" } },
          { content: { $regex: escapeRegex(q), $options: "i" } },
        ],
      });
    res.json(
      await AcademicResource.find(filter)
        .sort({ updatedAt: -1 })
        .limit(50)
        .lean(),
    );
  });
  router.post("/resources", admin, validate(resourceSchema), async (req, res) =>
    res.status(201).json(
      await AcademicResource.create({
        ...req.body,
        approvedBy: req.user._id,
      }),
    ),
  );
  router.delete("/resources/:id", admin, async (req, res) => {
    const result = await AcademicResource.deleteOne({ _id: req.params.id });
    res.sendStatus(result.deletedCount ? 204 : 404);
  });
  router.get("/notice-actions", async (req, res) =>
    res.json(
      await NoticeAction.find({ owner: req.user._id })
        .sort({ deadline: 1, createdAt: -1 })
        .limit(100)
        .lean(),
    ),
  );
  router.post("/notice-actions/:noticeId", async (req, res) => {
    const n = await Notification.findById(req.params.noticeId);
    if (!n || !matchesProfile(n, req.user)) return res.sendStatus(404);
    const item = await NoticeAction.findOneAndUpdate(
      { owner: req.user._id, notice: n._id },
      {
        $setOnInsert: {
          owner: req.user._id,
          notice: n._id,
          title: n.title,
          sourceUrl: n.documentUrl || n.sourceUrl,
          deadline: n.deadline,
          sample: n.sample,
          requiredDocuments: n.requiredDocuments || [],
          steps: (n.actionSteps?.length
            ? n.actionSteps
            : [
                "Read the official notice",
                "Confirm the requirements with your college",
              ]
          ).map((title) => ({ title, done: false })),
        },
      },
      { upsert: true, new: true, runValidators: true },
    );
    res.status(201).json(item);
  });
  router.patch(
    "/notice-actions/:id/steps/:stepId",
    validate(z.object({ done: z.boolean() }).strict()),
    async (req, res) => {
      const action = await NoticeAction.findOneAndUpdate(
        {
          _id: req.params.id,
          owner: req.user._id,
          "steps._id": req.params.stepId,
        },
        { $set: { "steps.$.done": req.body.done } },
        { new: true },
      );
      if (!action) return res.sendStatus(404);
      res.json(action);
    },
  );
  router.get("/plans", async (req, res) =>
    res.json(
      await StudyPlan.find({ owner: req.user._id })
        .sort({ createdAt: -1 })
        .limit(10)
        .lean(),
    ),
  );
  router.post(
    "/plans",
    validate(
      z
        .object({
          goal: z.string().trim().min(3).max(200),
          kind: z.enum(["routine", "catch-up"]),
          minutesPerDay: z.coerce.number().int().min(15).max(360),
          days: z.coerce.number().int().min(1).max(14).default(7),
          missedDays: z.coerce.number().int().min(0).max(180).default(0),
          examDate: z.iso.date().optional(),
        })
        .strict(),
    ),
    async (req, res) => {
      if (req.body.examDate && req.body.examDate < dateKey())
        return res
          .status(400)
          .json({ message: "Choose today or a future exam date." });
      const [subjects, logs] = await Promise.all([
        Subject.find({ owner: req.user._id }).limit(100).lean(),
        StudyLog.find({ owner: req.user._id })
          .sort({ date: -1 })
          .limit(500)
          .select("subject topic date")
          .lean(),
      ]);
      if (!subjects.length)
        return res.status(400).json({
          message: "Add a subject and topics before building a plan.",
        });
      const plan = buildPlan({ ...req.body, subjects, logs });
      res
        .status(201)
        .json(await StudyPlan.create({ ...plan, owner: req.user._id }));
    },
  );
  router.patch(
    "/plans/:id/tasks/:taskId",
    validate(z.object({ done: z.boolean() }).strict()),
    async (req, res) => {
      const plan = await StudyPlan.findOneAndUpdate(
        {
          _id: req.params.id,
          owner: req.user._id,
          "days.tasks._id": req.params.taskId,
        },
        { $set: { "days.$[].tasks.$[task].done": req.body.done } },
        { arrayFilters: [{ "task._id": req.params.taskId }], new: true },
      );
      if (!plan) return res.sendStatus(404);
      res.json(plan);
    },
  );
  return router;
}
