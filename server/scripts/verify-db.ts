import mongoose from "mongoose";
import { connectDatabase, disconnectDatabase } from "../src/config/db.js";
import { UserModel } from "../src/models/User.model.js";
import { TripModel } from "../src/models/Trip.model.js";
import { FavoriteModel } from "../src/models/Favorite.model.js";

async function main() {
  await connectDatabase();
  const dbName = mongoose.connection.db?.databaseName;
  if (dbName !== "tripmate_vietnam") {
    throw new Error(`Expected database 'tripmate_vietnam', got '${dbName}'`);
  }

  // Đồng bộ index cho cả 3 collection (Mongoose tự tạo database & collections trên Atlas)
  await Promise.all([
    UserModel.syncIndexes(),
    TripModel.syncIndexes(),
    FavoriteModel.syncIndexes(),
  ]);

  const ping = await mongoose.connection.db?.admin().ping();
  console.log("[verify-db] MongoDB Atlas ping:", ping);
  console.log("[verify-db] Database:", dbName);
  console.log("[verify-db] Synced indexes for: users, trips, favorites — OK!");
  await disconnectDatabase();
}

main().catch(async (err) => {
  console.error("[verify-db] FAILED:", err);
  await disconnectDatabase();
  process.exit(1);
});
