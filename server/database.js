import mongoose from "mongoose";
export async function connectDatabase(uri, extra = {}) {
  mongoose.set("bufferCommands", false);
  mongoose.set("maxTimeMS", 5000);
  return mongoose.connect(uri, {
    maxPoolSize: Number(process.env.MONGO_POOL_SIZE || 50),
    minPoolSize: 5,
    maxConnecting: 5,
    waitQueueTimeoutMS: 5000,
    serverSelectionTimeoutMS: 10000,
    maxIdleTimeMS: 60000,
    autoIndex: process.env.NODE_ENV !== "production",
    ...(process.env.NODE_ENV === "production" ? { tls: true } : {}),
    ...extra,
  });
}
