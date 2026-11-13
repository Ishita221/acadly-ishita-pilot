import { Router } from "express";
import { once } from "node:events";
import { auth } from "./auth.js";
import { Subject, StudyLog } from "./models.js";
export function studyRoutes() {
  const router = Router();
  router.get("/study-summary", auth, async (req, res) => {
    const cutoff = new Date(Date.now() - 366 * 86400000).toLocaleDateString(
      "en-CA",
      { timeZone: "Asia/Kolkata" },
    );
    const [result] = await StudyLog.aggregate([
      { $match: { owner: req.user._id } },
      {
        $facet: {
          totals: [
            {
              $group: {
                _id: null,
                minutes: { $sum: "$duration" },
                sessions: { $sum: 1 },
              },
            },
          ],
          days: [{ $group: { _id: "$date" } }, { $count: "count" }],
          activity: [
            { $match: { date: { $gte: cutoff } } },
            { $group: { _id: "$date", minutes: { $sum: "$duration" } } },
            { $sort: { _id: 1 } },
          ],
          subjects: [
            { $group: { _id: "$subject", minutes: { $sum: "$duration" } } },
          ],
        },
      },
    ]).option({ maxTimeMS: 5000 });
    res.json({
      minutes: result.totals[0]?.minutes || 0,
      sessions: result.totals[0]?.sessions || 0,
      activeDays: result.days[0]?.count || 0,
      activity: result.activity.map((x) => ({
        date: x._id,
        minutes: x.minutes,
      })),
      subjects: result.subjects.map((x) => ({
        subject: String(x._id),
        minutes: x.minutes,
      })),
    });
  });
  router.get("/logs/export", auth, async (req, res, next) => {
    const subjects = await Subject.find({ owner: req.user._id })
      .select("name")
      .lean();
    const names = new Map(subjects.map((s) => [String(s._id), s.name]));
    const escape = (v) => {
      let str = String(v ?? "");
      if (/^[\s]*[=+@-]/.test(str)) str = "'" + str;
      return '"' + str.replaceAll('"', '""') + '"';
    };
    res.set({
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="acadly-study-history.csv"',
      "Cache-Control": "no-store",
    });
    res.write("Date,Subject,Topic,Minutes,Status,Notes\r\n");
    const cursor = StudyLog.find({ owner: req.user._id })
      .sort({ date: -1, createdAt: -1 })
      .lean()
      .cursor({ batchSize: 200 });
    res.once("close", () => cursor.close().catch(() => {}));
    try {
      for await (const log of cursor) {
        if (res.destroyed) break;
        const line =
          [
            log.date,
            names.get(String(log.subject)),
            log.topic,
            log.duration,
            log.status,
            log.notes,
          ]
            .map(escape)
            .join(",") + "\r\n";
        if (!res.write(line))
          await new Promise((resolve) => {
            const done = () => {
              res.off("drain", done);
              res.off("close", done);
              resolve();
            };
            res.once("drain", done);
            res.once("close", done);
          });
      }
      res.end();
    } catch (e) {
      if (!res.headersSent) next(e);
      else res.destroy();
    } finally {
      await cursor.close();
    }
  });
  return router;
}
