import { Router } from "express";
import {randomBytes} from 'node:crypto';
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
  router.post('/recovery-code',auth,limiter,validate(z.object({password:z.string().min(1).max(72)}).strict()),async(req,res)=>{
    const account=await User.findById(req.user._id).select('+passwordHash');
    if(!await bcrypt.compare(req.body.password,account.passwordHash))return res.status(403).json({message:'Your current password is incorrect.'});
    const code=randomBytes(32).toString('hex');
    const saved=await User.updateOne({_id:account._id,sessionVersion:req.user.sessionVersion},{$set:{recoveryCodeHash:tokenHash(code)}});
    if(!saved.matchedCount)return res.status(409).json({message:'Your session changed. Sign in again to generate a code.'});
    res.json({code,message:'Save this recovery code privately. Creating a new code invalidates the previous one.'});
  });
  router.post('/recover-password',limiter,validate(z.object({email:email.shape.email,code:token,password:registrationSchema.shape.password}).strict()),async(req,res)=>{
    const query={email:req.body.email,recoveryCodeHash:tokenHash(req.body.code)};
    if(!await User.exists(query))return res.status(400).json({message:'Email or recovery code is invalid.'});
    const passwordHash=await bcrypt.hash(req.body.password,12);
    const account=await User.findOneAndUpdate(query,{$set:{passwordHash},$unset:{recoveryCodeHash:'',resetTokenHash:'',resetExpires:''},$inc:{sessionVersion:1}});
    if(!account)return res.status(400).json({message:'Email or recovery code is invalid.'});
    res.clearCookie('acadly_session',{...cookieOptions(),maxAge:undefined});
    res.json({message:'Password updated. Your recovery code has been used; generate a new one after signing in.'});
  });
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
          $unset: { resetTokenHash: "", resetExpires: "", recoveryCodeHash:"" },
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
