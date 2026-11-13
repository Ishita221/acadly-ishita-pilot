import mongoose from "mongoose";
const { Schema, model } = mongoose;
const owner = {
  type: Schema.Types.ObjectId,
  ref: "User",
  required: true,
  index: true,
};
export const AcademicResource = model(
  "AcademicResource",
  new Schema(
    {
      title: { type: String, required: true },
      content: { type: String, required: true },
      sourceUrl: { type: String, required: true },
      university: { type: String, default: "AKTU" },
      courses: [String],
      branches: [String],
      academicYears: [Number],
      semesters: [Number],
      approvedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    },
    { timestamps: true },
  ),
);
AcademicResource.schema.index({ university: 1, updatedAt: -1 });
AcademicResource.schema.index({ title: "text", content: "text" });
export const NoticeAction = model(
  "NoticeAction",
  new Schema(
    {
      owner,
      notice: {
        type: Schema.Types.ObjectId,
        ref: "Notification",
        required: true,
      },
      title: String,
      sourceUrl: String,
      deadline: Date,
      sample: Boolean,
      steps: [{ title: String, done: { type: Boolean, default: false } }],
      requiredDocuments: [String],
    },
    { timestamps: true },
  ),
);
NoticeAction.schema.index({ owner: 1, notice: 1 }, { unique: true });
NoticeAction.schema.index({ owner: 1, deadline: 1 });
export const StudyPlan = model(
  "StudyPlan",
  new Schema(
    {
      owner,
      kind: { type: String, enum: ["routine", "catch-up"], required: true },
      goal: String,
      minutesPerDay: Number,
      missedDays: Number,
      examDate: String,
      days: [
        {
          date: String,
          tasks: [
            {
              subject: { type: Schema.Types.ObjectId, ref: "Subject" },
              topicId: Schema.Types.ObjectId,
              title: String,
              duration: Number,
              review: Boolean,
              done: { type: Boolean, default: false },
            },
          ],
        },
      ],
    },
    { timestamps: true },
  ),
);
StudyPlan.schema.index({ owner: 1, createdAt: -1 });
