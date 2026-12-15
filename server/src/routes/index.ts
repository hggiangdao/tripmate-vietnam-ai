import { Router } from "express";
import {
  aiChatProxyController,
  aiGetSessionProxyController,
  aiResetSessionProxyController,
} from "../controllers/ai.controller.js";
import {
  loginController,
  logoutController,
  meController,
  refreshController,
  registerController,
  updateProfileController,
} from "../controllers/auth.controller.js";
import {
  getDestinationController,
  listDestinationsController,
} from "../controllers/destination.controller.js";
import {
  addFavoriteController,
  listFavoritesController,
  removeFavoriteController,
} from "../controllers/favorite.controller.js";
import {
  claimTripController,
  deleteTripController,
  getPublicSharedTripController,
  getTripController,
  listTripsController,
  toggleShareTripController,
  updateTripEditsController,
} from "../controllers/trip.controller.js";
import { optionalAuth, requireAuth } from "../middleware/auth.middleware.js";
import { validateBody, validateQuery } from "../middleware/validate.middleware.js";
import {
  aiChatSchema,
  claimTripSchema,
  destinationsQuerySchema,
  favoriteBodySchema,
  loginSchema,
  registerSchema,
  toggleShareSchema,
  updateProfileSchema,
  updateTripEditsSchema,
} from "../schemas/validation.js";
import { aiProxyService } from "../services/aiProxy.service.js";
import mongoose from "mongoose";

export const apiRouter = Router();

// Health check
apiRouter.get("/health", async (_req, res) => {
  const aiStatus = await aiProxyService.checkHealth();
  res.status(200).json({
    success: true,
    data: {
      server: "ok",
      database: mongoose.connection.readyState === 1 ? "connected" : "disconnected",
      dbName: mongoose.connection.db?.databaseName ?? null,
      aiService: aiStatus.online ? "online" : "offline",
    },
  });
});

// Auth & User Profile
apiRouter.post("/auth/register", validateBody(registerSchema), registerController);
apiRouter.post("/auth/login", validateBody(loginSchema), loginController);
apiRouter.post("/auth/refresh", refreshController);
apiRouter.post("/auth/logout", optionalAuth, logoutController);
apiRouter.get("/auth/me", requireAuth, meController);
apiRouter.patch("/users/profile", requireAuth, validateBody(updateProfileSchema), updateProfileController);

// Destinations Catalog (65 điểm đến Việt Nam + ảnh thật)
apiRouter.get(
  "/destinations",
  optionalAuth,
  validateQuery(destinationsQuerySchema),
  listDestinationsController
);
apiRouter.get("/destinations/:id", optionalAuth, getDestinationController);

// AI Planner Proxy (hỗ trợ cả Guest lẫn User đã đăng nhập)
apiRouter.post("/ai/chat", optionalAuth, validateBody(aiChatSchema), aiChatProxyController);
apiRouter.get("/ai/session/:threadId", optionalAuth, aiGetSessionProxyController);
apiRouter.post("/ai/reset", optionalAuth, aiResetSessionProxyController);

// Saved Trips (yêu cầu đăng nhập & bảo vệ chống IDOR)
apiRouter.get("/trips", requireAuth, listTripsController);
apiRouter.post("/trips/claim", requireAuth, validateBody(claimTripSchema), claimTripController);
apiRouter.get("/trips/:id", requireAuth, getTripController);
apiRouter.patch("/trips/:id/edits", requireAuth, validateBody(updateTripEditsSchema), updateTripEditsController);
apiRouter.post("/trips/:id/share", requireAuth, validateBody(toggleShareSchema), toggleShareTripController);
apiRouter.delete("/trips/:id", requireAuth, deleteTripController);

// Public Shared Trip (không cần đăng nhập)
apiRouter.get("/public/trips/:shareSlug", getPublicSharedTripController);

// Favorites
apiRouter.get("/favorites", requireAuth, listFavoritesController);
apiRouter.post(
  "/favorites/:destinationId",
  requireAuth,
  validateBody(favoriteBodySchema),
  addFavoriteController
);
apiRouter.delete("/favorites/:destinationId", requireAuth, removeFavoriteController);
