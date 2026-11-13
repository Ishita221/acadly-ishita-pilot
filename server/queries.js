import { z } from "zod";
export const pageQuery = z.object({
  page: z.coerce.number().int().min(1).max(2000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  q: z.string().max(100).optional(),
  category: z.string().max(40).optional(),
  sort: z.enum(["newest", "oldest", "priority"]).default("newest"),
  unread: z.enum(["true", "false"]).optional(),
  bookmarked: z.enum(["true", "false"]).optional(),
});
export const escapeRegex = (text) =>
  text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export function noticeFilter(user) {
  return {
    university: user.university,
    $and: [
      ["courses", "course"],
      ["branches", "branch"],
      ["academicYears", "academicYear"],
      ["semesters", "semester"],
    ].map(([field, key]) => ({
      $or: [
        { [field]: { $size: 0 } },
        { [field]: { $exists: false } },
        { [field]: user[key] },
      ],
    })),
  };
}
