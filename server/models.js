import mongoose from "mongoose";
const { Schema, model } = mongoose;
const userSchema = new Schema(
  {
    fullName: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true },
    passwordHash: { type: String, required: true, select: false },
    emailVerified: { type: Boolean, default: false },
    verificationTokenHash: { type: String, select: false },
    verificationExpires: { type: Date, select: false },
    resetTokenHash: { type: String, select: false },
    resetExpires: { type: Date, select: false },
    recoveryCodeHash: {type:String,select:false},
    university: { type: String, default: "AKTU" },
    course: String,
    branch: String,
    academicYear: Number,
    semester: Number,
    role: {
      type: String,
      enum: ["student", "admin", "security", "owner"],
      default: "student",
    },
    sessionVersion: { type: Number, default: 0 },
    readNotifications: [String],
    bookmarks: [String],
  },
  { timestamps: true },
);
export const User = model("User", userSchema);
export const Subject = model(
  "Subject",
  new Schema(
    {
      owner: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true,
        index: true,
      },
      name: { type: String, required: true },
      color: { type: String, default: "#8c78b4" },
      topics: [
        {
          title: String,
          status: {
            type: String,
            enum: ["Not started", "In progress", "Completed"],
            default: "Not started",
          },
        },
      ],
    },
    { timestamps: true },
  ),
);
export const StudyLog = model(
  "StudyLog",
  new Schema(
    {
      owner: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true,
        index: true,
      },
      subject: { type: Schema.Types.ObjectId, ref: "Subject", required: true },
      topic: String,
      date: String,
      duration: Number,
      notes: String,
      status: {
        type: String,
        enum: ["Not started", "In progress", "Completed"],
        default: "In progress",
      },
    },
    { timestamps: true },
  ),
);
export const Notification = model(
  "Notification",
  new Schema(
    {
      title: String,
      body: String,
      category: String,
      university: { type: String, default: "AKTU" },
      courses: [String],
      branches: [String],
      academicYears: [Number],
      semesters: [Number],
      publishedAt: Date,
      deadline: Date,
      priority: { type: String, enum: ["normal", "high"], default: "normal" },
      sourceName: String,
      sourceUrl: String,
      documentUrl: String,
      actionSteps: [String],
      requiredDocuments: [String],
      sample: { type: Boolean, default: false },
      reviewed: { type: Boolean, default: false },
      externalId: { type: String, sparse: true, unique: true },
    },
    { timestamps: true },
  ),
);
export const Conversation = model(
  "Conversation",
  new Schema(
    {
      owner: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true,
      },
      encryptedHistory: {
        version: Number,
        keyId: String,
        iv: String,
        tag: String,
        ciphertext: String,
      },
    },
    { timestamps: true },
  ),
);

Subject.schema.index({ owner: 1, createdAt: 1 });
StudyLog.schema.index({ owner: 1, date: -1, createdAt: -1 });
StudyLog.schema.index({ owner: 1, subject: 1 });
Notification.schema.index({ university: 1, publishedAt: -1 });
Notification.schema.index({ university: 1, priority: 1, publishedAt: -1 });
Conversation.schema.index({ owner: 1 }, { unique: true });

export const SecurityAudit = model(
  "SecurityAudit",
  new Schema(
    {
      reviewer: { type: Schema.Types.ObjectId, ref: "User", required: true },
      target: { type: Schema.Types.ObjectId, ref: "User" },
      targetEmail: String,
      action: { type: String, required: true },
      incidentId: String,
      reason: String,
    },
    { timestamps: { createdAt: true, updatedAt: false } },
  ),
);
SecurityAudit.schema.index({ createdAt: -1 });
SecurityAudit.schema.index({ target: 1, createdAt: -1 });

export const SystemStatus = model(
  "SystemStatus",
  new Schema(
    {
      key: { type: String, required: true, unique: true },
      value: Schema.Types.Mixed,
    },
    { timestamps: true },
  ),
);

User.schema.index({ resetTokenHash: 1 }, { sparse: true });
User.schema.index({ verificationTokenHash: 1 }, { sparse: true });
