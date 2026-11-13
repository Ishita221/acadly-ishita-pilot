import { Router } from "express";
import bcrypt from "bcrypt";
import { z } from "zod";
import { auth, publicUser } from "./auth.js";
import { validate } from "./validation.js";
import { User, Conversation, SecurityAudit } from "./models.js";
import { decryptMessages } from "./chat-crypto.js";
import { rateLimit } from "express-rate-limit";
import { RedisStore } from "rate-limit-redis";
export function securityRoutes(redis) {
  const router = Router();
  router.use(auth, (req, res, next) =>
    ["security", "owner"].includes(req.user.role)
      ? next()
      : res.status(403).json({
          message: "Designated security reviewer access is required.",
        }),
  );
  const limiter = rateLimit({
    windowMs: 15 * 60000,
    limit: 5,
    keyGenerator: (req) => String(req.user._id),
    message: { message: "Too many security review attempts. Please wait." },
    ...(redis
      ? {
          store: new RedisStore({
            prefix: "acadly:security-review:",
            sendCommand: (...args) => redis.sendCommand(args),
          }),
        }
      : {}),
  });
  router.post(
    "/chat-review",
    limiter,
    validate(
      z
        .object({
          email: z.email().transform((v) => v.toLowerCase()),
          password: z.string().min(1).max(72),
          incidentId: z.string().trim().min(3).max(100),
          reason: z.string().trim().min(20).max(1000),
        })
        .strict(),
    ),
    async (req, res) => {
      res.set("Cache-Control", "no-store");
      const reviewer = await User.findById(req.user._id).select(
        "+passwordHash",
      );
      const valid =
        reviewer &&
        (await bcrypt.compare(req.body.password, reviewer.passwordHash));
      if (!valid) {
        await SecurityAudit.create({
          reviewer: req.user._id,
          action: "chat-review-denied",
          incidentId: req.body.incidentId,
          reason: "Password reauthentication failed",
          targetEmail: req.body.email,
        });
        return res
          .status(403)
          .json({ message: "Password verification failed." });
      }
      const student = await User.findOne({ email: req.body.email });
      // Record the access before reading or decrypting content; an audit failure denies access.
      const event = await SecurityAudit.create({
        reviewer: req.user._id,
        target: student?._id,
        targetEmail: req.body.email,
        action: student ? "chat-reviewed" : "chat-review-no-account",
        incidentId: req.body.incidentId,
        reason: req.body.reason,
      });
      if (!student)
        return res.status(404).json({
          message: "Account not found. The review attempt was logged.",
        });
      const conversation = await Conversation.findOne({ owner: student._id });
      const messages = decryptMessages(
        student._id,
        conversation?.encryptedHistory,
      );
      res.json({
        auditId: event._id,
        student: { fullName: student.fullName, email: student.email },
        messages,
      });
    },
  );
  router.get("/audit", async (req, res) => {
    res.set("Cache-Control", "no-store");
    res.json(
      await SecurityAudit.find()
        .sort({ createdAt: -1 })
        .limit(100)
        .populate("reviewer", "fullName email")
        .lean(),
    );
  });
  return router;
}
