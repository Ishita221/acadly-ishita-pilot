import { randomBytes, createHash } from "node:crypto";
import { User } from "../models.js";
export const tokenHash = (token) =>
  createHash("sha256").update(token).digest("hex");
export async function sendAccountEmail(user, kind) {
  const token = randomBytes(32).toString("hex"),
    hash = tokenHash(token),
    verify = kind === "verify";
  await User.updateOne(
    { _id: user._id },
    {
      $set: {
        [verify ? "verificationTokenHash" : "resetTokenHash"]: hash,
        [verify ? "verificationExpires" : "resetExpires"]: new Date(
          Date.now() + (verify ? 24 : 1) * 3600000,
        ),
      },
    },
  );
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) return false;
  const base =
    process.env.PUBLIC_APP_URL ||
    process.env.RENDER_EXTERNAL_URL ||
    "http://127.0.0.1:5173";
  const link = new URL(verify ? "/verify-email" : "/reset-password", base);
  link.searchParams.set("token", token);
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    signal: AbortSignal.timeout(12000),
    headers: {
      Authorization: "Bearer " + process.env.RESEND_API_KEY,
      "Content-Type": "application/json",
      "Idempotency-Key": `acadly-${kind}-${hash}`,
    },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM,
      to: [user.email],
      subject: verify
        ? "Verify your Acadly email"
        : "Reset your Acadly password",
      text: `${verify ? "Confirm your email to use your academic workspace and AI allowance." : "Use this link to choose a new password."}\n\n${link.href}\n\nThis link expires in ${verify ? "24 hours" : "1 hour"}. If you did not request this, you can ignore this email.\n\nAcadly — Your Academic Life, Simplified.`,
    }),
  });
  if (!response.ok) throw Error("Transactional email delivery unavailable");
  return true;
}
