import { Notification } from "../models.js";
// Adapters must only fetch permitted official sources; the scheduler controls automatic imports.
export class NotificationIngestionService {
  constructor(adapters = []) {
    this.adapters = adapters;
  }
  async sync() {
    const results = [];
    for (const adapter of this.adapters) {
      const notices = await adapter.fetch();
      for (const notice of notices) {
        const { noticeSchema } = await import("../validation.js");
        const { id, ...content } = notice;
        if (!id) throw Error("Adapter notices require a stable id");
        const parsed = noticeSchema.parse({ ...content, sample: false });
        const existing = await Notification.findOne({
          externalId: adapter.id + ":" + id,
        })
          .select("reviewed")
          .lean();
        await Notification.updateOne(
          { externalId: adapter.id + ":" + id },
          existing?.reviewed ? { $setOnInsert: parsed } : { $set: parsed },
          { upsert: true },
        );
      }
      results.push({ source: adapter.id, count: notices.length });
    }
    return results;
  }
}
export async function seedSamples() {
  if (await Notification.estimatedDocumentCount()) return;
  const today = new Date();
  await Notification.insertMany(
    [
      [
        "Odd semester examination form — sample",
        "Review the examination form process and confirm your academic details with your college. This is an illustrative sample, not an official university announcement.",
        "Examination",
        "high",
        3,
      ],
      [
        "Scholarship application checklist — sample",
        "An example reminder to prepare income certificates, enrollment details, and supporting documents. Check the official university portal for actual eligibility and deadlines.",
        "Scholarships",
        "normal",
        7,
      ],
      [
        "Semester academic calendar — sample",
        "An illustrative calendar notice for planning classes, revision, and internal assessments. No official dates are asserted.",
        "Academic calendar",
        "normal",
        null,
      ],
      [
        "Result announcement — sample",
        "An example of a result notification. Visit the official university website to check whether your results have been published.",
        "Results",
        "normal",
        null,
      ],
      [
        "Admit card instructions — sample",
        "A demonstration notice explaining where admit card instructions would appear. Confirm actual instructions with your college.",
        "Admit cards",
        "normal",
        null,
      ],
    ].map(([title, body, category, priority, days], i) => ({
      title,
      body,
      category,
      priority,
      university: "AKTU",
      courses: i === 3 ? ["B.Tech"] : [],
      branches: [],
      academicYears: [],
      semesters: [],
      publishedAt: new Date(today - i * 86400000),
      deadline: days ? new Date(+today + days * 86400000) : null,
      sourceName: "Sample · official portal reference",
      sourceUrl: "https://aktu.ac.in/",
      sample: true,
    })),
  );
}
