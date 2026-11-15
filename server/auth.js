import jwt from "jsonwebtoken";
import { User } from "./models.js";
export const cookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: process.env.CROSS_SITE_COOKIE === "true" ? "none" : "lax",
  path: "/",
  maxAge: 7 * 86400000,
});
export const publicUser = (u) => {
  const o = u.toObject();
  delete o.passwordHash;
  delete o.sessionVersion;
  for (const key of [
    "verificationTokenHash",
    "verificationExpires",
    "resetTokenHash",
    "resetExpires",
    "recoveryCodeHash",
  ])
    delete o[key];
  return o;
};
export function setSession(res, u) {
  const token = jwt.sign(
    { sub: String(u._id), v: u.sessionVersion },
    process.env.JWT_SECRET,
    { expiresIn: "7d", issuer: "acadly", audience: "acadly-web" },
  );
  res.cookie("acadly_session", token, cookieOptions());
}
export async function auth(req, res, next) {
  let payload;
  try {
    const token = req.cookies.acadly_session;
    if (!token) throw Error();
    payload = jwt.verify(token, process.env.JWT_SECRET, {
      issuer: "acadly",
      audience: "acadly-web",
      algorithms: ["HS256"],
    });
  } catch {
    return res.status(401).json({ message: "Please sign in to continue." });
  }
  try {
    const user = await User.findById(payload.sub);
    if (!user || payload.v !== user.sessionVersion)
      return res.status(401).json({ message: "Please sign in to continue." });
    req.user = user;
    req.session = payload;
    next();
  } catch {
    return res
      .status(503)
      .json({
        message: "Account service temporarily unavailable. Please try again.",
      });
  }
}
export const admin = (req, res, next) =>
  ["admin", "owner"].includes(req.user.role)
    ? next()
    : res.status(403).json({ message: "Administrator access required." });
