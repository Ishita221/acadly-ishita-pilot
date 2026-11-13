import {
  AcademicResource,
  NoticeAction,
  StudyPlan,
} from "./learning-models.js";
import "dotenv/config";
import mongoose from "mongoose";
import {
  User,
  Subject,
  StudyLog,
  Notification,
  Conversation,
  SecurityAudit,
  SystemStatus,
} from "./models.js";
if (!process.env.MONGODB_URI) throw Error("MONGODB_URI is required");
await mongoose.connect(process.env.MONGODB_URI);
try {
  for (const model of [
    User,
    Subject,
    StudyLog,
    Notification,
    Conversation,
    SecurityAudit,
    SystemStatus,
    AcademicResource,
    NoticeAction,
    StudyPlan,
  ])
    await model.createIndexes();
  console.log("Database indexes created.");
} finally {
  await mongoose.disconnect();
}
