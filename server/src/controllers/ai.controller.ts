import type { NextFunction, Request, Response } from "express";
import { AppError } from "../middleware/errorHandler.js";
import { TripModel } from "../models/Trip.model.js";
import { UserModel } from "../models/User.model.js";
import { aiProxyService } from "../services/aiProxy.service.js";
import { assertTripOwnership, syncAIToTrip } from "../services/tripSync.service.js";
import type {
  AIServiceChatResponse,
  ApiResponse,
  ClientAIChatResponseData,
  PackageTier,
} from "../types/contracts.js";

/**
 * Bổ sung nhẹ ngữ cảnh Hồ sơ du lịch cá nhân vào tin nhắn ĐẦU TIÊN của phiên mới
 * (không đụng vào mã nguồn ai_service).
 */
async function enrichFirstMessageWithProfile(
  userId: string,
  message: string
): Promise<string> {
  const user = await UserModel.findById(userId).lean();
  const profile = user?.travelProfile;
  if (!profile) return message;

  const hints: string[] = [];
  const lower = message.toLowerCase();
  if (profile.defaultOrigin && !/(từ |ở |xuất phát)/i.test(lower)) {
    hints.push(`xuất phát từ ${profile.defaultOrigin}`);
  }
  if (profile.favoriteStyles?.length && !/(biển|núi|chill|nghỉ dưỡng|ẩm thực|hẻo lánh|săn mây)/i.test(lower)) {
    hints.push(`thích ${profile.favoriteStyles.slice(0, 3).join(", ")}`);
  }
  if (!hints.length) return message;
  return `${message} (Hồ sơ mặc định: ${hints.join("; ")})`;
}

export async function aiChatProxyController(
  req: Request,
  res: Response<ApiResponse<ClientAIChatResponseData>>,
  next: NextFunction
): Promise<void> {
  try {
    const body = req.body as {
      message: string;
      tripId?: string | null;
      threadId?: string | null;
      selectedPackageTier?: PackageTier | null;
      useTravelProfile?: boolean;
      language?: "vi" | "en";
    };

    let targetThreadId = body.threadId ?? null;
    let ownedTrip = null;

    // Nếu người dùng đã đăng nhập -> kiểm tra chặt quyền sở hữu Trip/threadId (chống IDOR)
    if (req.user?.id) {
      if (body.tripId) {
        ownedTrip = await assertTripOwnership(body.tripId, req.user.id);
        targetThreadId = ownedTrip.aiThreadId;
      } else if (targetThreadId) {
        const existing = await TripModel.findOne({ aiThreadId: targetThreadId });
        if (existing) {
          if (String(existing.userId) !== req.user.id) {
            throw new AppError(403, "FORBIDDEN", "Bạn không có quyền truy cập phiên trò chuyện này.");
          }
          ownedTrip = existing;
        }
      }
    } else if (targetThreadId) {
      // Khách vãng lai không được truy cập vào threadId đã thuộc về một user có tài khoản
      const claimed = await TripModel.findOne({ aiThreadId: targetThreadId }).lean();
      if (claimed) {
        throw new AppError(401, "UNAUTHORIZED", "Phiên này thuộc về tài khoản đã đăng ký. Vui lòng đăng nhập.");
      }
    }

    let finalMessage = body.message.trim();
    const isBrandNewSession = !targetThreadId && !body.selectedPackageTier;
    if (req.user?.id && isBrandNewSession && body.useTravelProfile !== false && finalMessage) {
      finalMessage = await enrichFirstMessageWithProfile(req.user.id, finalMessage);
    }

    const aiResponse = await aiProxyService.sendChat({
      message: finalMessage,
      thread_id: targetThreadId,
      selected_package_tier: body.selectedPackageTier ?? null,
      language: body.language ?? "vi",
    });

    let tripId: string | null = null;
    if (req.user?.id) {
      const synced = await syncAIToTrip(req.user.id, aiResponse, ownedTrip);
      tripId = synced.id;
    }

    res.status(200).json({
      success: true,
      data: {
        tripId,
        ai: aiResponse,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function aiGetSessionProxyController(
  req: Request,
  res: Response<ApiResponse<AIServiceChatResponse>>,
  next: NextFunction
): Promise<void> {
  try {
    const threadId = String(req.params.threadId ?? "").trim();
    const existing = await TripModel.findOne({ aiThreadId: threadId }).lean();
    if (existing) {
      if (!req.user?.id) {
        throw new AppError(401, "UNAUTHORIZED", "Vui lòng đăng nhập để xem phiên trò chuyện này.");
      }
      if (String(existing.userId) !== req.user.id) {
        throw new AppError(403, "FORBIDDEN", "Bạn không có quyền xem phiên trò chuyện này.");
      }
    }

    const session = await aiProxyService.getSession(threadId);
    res.status(200).json({ success: true, data: session });
  } catch (err) {
    next(err);
  }
}

export async function aiResetSessionProxyController(
  req: Request,
  res: Response<ApiResponse<AIServiceChatResponse>>,
  next: NextFunction
): Promise<void> {
  try {
    const threadId = (req.body as { threadId?: string | null })?.threadId ?? null;
    if (threadId) {
      const existing = await TripModel.findOne({ aiThreadId: threadId }).lean();
      if (existing && (!req.user?.id || String(existing.userId) !== req.user.id)) {
        throw new AppError(403, "FORBIDDEN", "Bạn không có quyền đặt lại phiên trò chuyện này.");
      }
    }
    const fresh = await aiProxyService.resetSession(threadId);
    res.status(200).json({ success: true, data: fresh });
  } catch (err) {
    next(err);
  }
}
