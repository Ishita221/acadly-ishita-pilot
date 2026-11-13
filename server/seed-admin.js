import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcrypt";
import { User } from "./models.js";
if (
  !process.env.MONGODB_URI ||
  !process.env.ADMIN_EMAIL ||
  !process.env.ADMIN_PASSWORD
)
  throw Error("Set MONGODB_URI, ADMIN_EMAIL and ADMIN_PASSWORD.");
if (
  process.env.ADMIN_PASSWORD.length < 12 ||
  Buffer.byteLength(process.env.ADMIN_PASSWORD) > 72
)
  throw Error("Admin password must be 12–72 bytes.");
const role = process.env.ADMIN_ROLE || "admin";
if (!["admin", "security", "owner"].includes(role))
  throw Error("ADMIN_ROLE must be admin, security or owner");
await mongoose.connect(process.env.MONGODB_URI);
const email = process.env.ADMIN_EMAIL.toLowerCase();
if (await User.exists({ email }))
  throw Error(
    "Account already exists; promote it deliberately in the database instead.",
  );
await User.create({
  fullName: "Acadly Administrator",
  email,
  passwordHash: await bcrypt.hash(process.env.ADMIN_PASSWORD, 12),
  role,
  emailVerified: true,
  university: "AKTU",
  course: "B.Tech",
  branch: "Computer Science",
  academicYear: 1,
  semester: 1,
});
console.log("Administrator created. No credentials were printed.");
await mongoose.disconnect();
