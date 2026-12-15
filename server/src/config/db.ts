import mongoose from "mongoose";
import { env } from "./env.js";

export async function connectDatabase(uri?: string): Promise<typeof mongoose> {
  const targetUri = uri ?? (env.NODE_ENV === "test" && env.MONGODB_TEST_URI ? env.MONGODB_TEST_URI : env.MONGODB_URI);

  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }

  mongoose.set("strictQuery", true);

  await mongoose.connect(targetUri, {
    serverSelectionTimeoutMS: 12000,
    socketTimeoutMS: 20000,
  });

  const dbName = mongoose.connection.db?.databaseName ?? "unknown";
  if (env.NODE_ENV !== "test") {
    console.log(`[MongoDB] Kết nối thành công tới database: ${dbName}`);
  }
  return mongoose;
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
