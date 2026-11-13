import { z } from "zod";
export const profileSchema = z
  .object({
    fullName: z.string().trim().min(2).max(100),
    university: z.string().trim().min(2).max(150),
    course: z.string().trim().min(1).max(80),
    branch: z.string().trim().min(1).max(100),
    academicYear: z.coerce.number().int().min(1).max(6),
    semester: z.coerce.number().int().min(1).max(12),
  })
  .strict();
export const registrationSchema = profileSchema.extend({
  email: z
    .email()
    .max(254)
    .transform((v) => v.toLowerCase()),
  password: z
    .string()
    .min(10)
    .max(72)
    .refine(
      (v) => Buffer.byteLength(v, "utf8") <= 72,
      "Password must be no more than 72 UTF-8 bytes",
    ),
});
export const logSchema = z
  .object({
    subject: z.string().regex(/^[a-f\d]{24}$/i),
    topic: z.string().trim().min(1).max(200),
    date: z.iso
      .date()
      .refine(
        (v) =>
          v <=
          new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }),
        "Study date cannot be in the future",
      ),
    duration: z.coerce.number().int().min(1).max(1440),
    notes: z.string().max(3000).default(""),
    status: z
      .enum(["Not started", "In progress", "Completed"])
      .default("In progress"),
  })
  .strict();
const officialUrl = z.url().refine((v) => {
  const u = new URL(v);
  return (
    u.protocol === "https:" &&
    (u.hostname === "aktu.ac.in" || u.hostname.endsWith(".aktu.ac.in"))
  );
}, "Use an HTTPS official aktu.ac.in source");
export const noticeSchema = z
  .object({
    title: z.string().trim().min(5).max(250),
    body: z.string().min(10).max(10000),
    category: z.enum([
      "General",
      "Examination",
      "Results",
      "Admit cards",
      "Scholarships",
      "Academic calendar",
      "Deadlines",
    ]),
    university: z.string().default("AKTU"),
    courses: z.array(z.string()).max(30).default([]),
    branches: z.array(z.string()).max(30).default([]),
    academicYears: z.array(z.number().int().min(1).max(6)).default([]),
    semesters: z.array(z.number().int().min(1).max(12)).default([]),
    publishedAt: z.iso.datetime(),
    deadline: z.iso.datetime().nullable().default(null),
    priority: z.enum(["normal", "high"]).default("normal"),
    sourceName: z.string().min(1).max(200),
    sourceUrl: officialUrl,
    documentUrl: officialUrl.optional(),
    actionSteps: z.array(z.string().trim().min(1).max(300)).max(20).default([]),
    requiredDocuments: z
      .array(z.string().trim().min(1).max(200))
      .max(20)
      .default([]),
    sample: z.boolean().default(false),
  })
  .strict();
export const validate = (schema) => (req, res, next) => {
  const r = schema.safeParse(req.body);
  if (!r.success)
    return res.status(400).json({
      message: r.error.issues
        .map((i) => `${i.path.join(".")}: ${i.message}`)
        .join("; "),
    });
  req.body = r.data;
  next();
};
export function matchesProfile(n, u) {
  return (
    n.university === u.university &&
    [
      ["courses", "course"],
      ["branches", "branch"],
      ["academicYears", "academicYear"],
      ["semesters", "semester"],
    ].every(([list, key]) => !n[list]?.length || n[list].includes(u[key]))
  );
}
