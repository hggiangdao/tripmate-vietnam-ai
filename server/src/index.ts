import { connectDatabase } from "./config/db.js";
import { env } from "./config/env.js";
import { createApp } from "./app.js";
import { loadDestinationCatalog } from "./services/destinationCatalog.service.js";

async function bootstrap() {
  await connectDatabase();
  const catalog = loadDestinationCatalog();
  console.log(`[Catalog] Đã nạp ${catalog.length} điểm đến Việt Nam sẵn sàng.`);

  const app = createApp();
  app.listen(env.PORT, () => {
    console.log("=".repeat(60));
    console.log(`  TripMate Vietnam Backend Server running on port ${env.PORT}`);
    console.log(`  Health: http://127.0.0.1:${env.PORT}/api/health`);
    console.log(`  AI Service Proxy -> ${env.AI_SERVICE_URL}`);
    console.log("=".repeat(60));
  });
}

bootstrap().catch((err) => {
  console.error("[Server Boot Failed]", err);
  process.exit(1);
});
