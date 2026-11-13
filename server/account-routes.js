import { Router } from "express";
import bcrypt from "bcrypt";
import { z } from "zod";
import { User } from "./models.js";
import { auth, cookieOptions } from "./auth.js";
import { validate, registrationSchema } from "./validation.js";
import { sendAccountEmail, tokenHash } from "./services/email.js";
export function accountRoutes(limiter) {
  const router = Router(),
    email = z
      .object({ email: z.email().transform((v) => v.toLowerCase()) })
      .strict(),
    token = z.string().regex(/^[a-f\d]{64}$/);
  router.post(
    "/forgot-password",
    limiter,
    validate(email),
    async (req, res) => {
      const user = await User.findOne({ email: req.body.email });
      if (user)
        try {
          await sendAccountEmail(user, "reset");
        } catch {
          console.error("Password reset email delivery unavailable");
        }
      res
        .status(202)
        .json({
          message:
            "If the account exists, a password reset email will be sent when email delivery is configured.",
        });
    },
  );
  router.post(
    "/reset-password",
    limiter,
    validate(
      z.object({ token, password: registrationSchema.shape.password }).strict(),
    ),
    async (req, res) => {
      const query = {
        resetTokenHash: tokenHash(req.body.token),
        resetExpires: { $gt: new Date() },
      };
      if (!(await User.exists(query)))
        return res
          .status(400)
          .json({ message: "The reset link is invalid or expired." });
      const passwordHash = await bcrypt.hash(req.body.password, 12);
      const user = await User.findOneAndUpdate(
        query,
        {
          $set: { passwordHash },
          $unset: { resetTokenHash: "", resetExpires: "" },
          $inc: { sessionVersion: 1 },
        },
        { new: true },
      );
      if (!user)
        return res
          .status(400)
          .json({ message: "The reset link has already been used." });
      res.clearCookie("acadly_session", {
        ...cookieOptions(),
        maxAge: undefined,
      });
      res.json({
        message: "Password updated. Sign in with your new password.",
      });
    },
  );
  router.post(
    "/verify-email",
    limiter,
    validate(z.object({ token }).strict()),
    async (req, res) => {
      const user = await User.findOneAndUpdate(
        {
          verificationTokenHash: tokenHash(req.body.token),
          verificationExpires: { $gt: new Date() },
        },
        {
          $set: { emailVerified: true },
          $unset: { verificationTokenHash: "", verificationExpires: "" },
        },
        { new: true },
      );
      if (!user)
        return res
          .status(400)
          .json({ message: "The verification link is invalid or expired." });
      res.json({
        message: "Email verified. Your AI allowance is now available.",
      });
    },
  );
  router.post("/resend-verification", auth, limiter, async (req, res) => {
    if (req.user.emailVerified)
      return res.json({ message: "Your email is already verified." });
    try {
      const sent = await sendAccountEmail(req.user, "verify");
      res
        .status(sent ? 202 : 503)
        .json({
          message: sent
            ? "Verification email sent."
            : "Email delivery is not configured yet. Contact the administrator.",
        });
    } catch {
      res
        .status(503)
        .json({
          message:
            "Email delivery is temporarily unavailable. Please try again later.",
        });
    }
  });
  return router;
}
