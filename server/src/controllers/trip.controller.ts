import type { NextFunction, Request, Response } from "express";
import { Types } from "mongoose";
import { AppError } from "../middleware/errorHandler.js";
import { TripModel, toTripDTO } from "../models/Trip.model.js";
import { aiProxyService } from "../services/aiProxy.service.js";
import {
  assertTripOwnership,
  generateShareSlug,
  syncAIToTrip,
} from "../services/tripSync.service.js";
import type { ApiResponse, TripDTO } from "../types/contracts.js";

export async function listTripsController(
  req: Request,
  res: Response<ApiResponse<{ trips: TripDTO[] }>>,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const docs = await TripModel.find({ userId: new Types.ObjectId(userId) }).sort({
      updatedAt: -1,
    });
    res.status(200).json({
      success: true,
      data: { trips: docs.map(toTripDTO) },
    });
  } catch (err) {
    next(err);
  }
}

export async function getTripController(
  req: Request,
  res: Response<ApiResponse<{ trip: TripDTO }>>,
  next: NextFunction
): Promise<void> {
  try {
    const trip = await assertTripOwnership(String(req.params.id ?? ""), req.user!.id);
    res.status(200).json({
      success: true,
      data: { trip: toTripDTO(trip) },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Gắn phiên Guest (threadId đang chat trước khi đăng nhập) vào tài khoản user vừa đăng nhập.
 */
export async function claimTripController(
  req: Request,
  res: Response<ApiResponse<{ trip: TripDTO }>>,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const { threadId, customTitle } = req.body as {
      threadId: string;
      customTitle?: string | null;
    };

    const existingOwner = await TripModel.findOne({ aiThreadId: threadId });
    if (existingOwner && String(existingOwner.userId) !== userId) {
      throw new AppError(403, "FORBIDDEN", "Phiên trò chuyện này thuộc về một tài khoản khác.");
    }

    const session = await aiProxyService.getSession(threadId);
    if (!session.found) {
      throw new AppError(404, "SESSION_NOT_FOUND", "Không tìm thấy phiên AI để lưu vào tài khoản.");
    }

    const dto = await syncAIToTrip(userId, session, existingOwner);
    if (customTitle !== undefined && customTitle !== null) {
      const updated = await TripModel.findByIdAndUpdate(
        dto.id,
        { $set: { "userEdits.customTitle": customTitle } },
        { new: true }
      );
      if (updated) {
        res.status(201).json({ success: true, data: { trip: toTripDTO(updated) } });
        return;
      }
    }

    res.status(201).json({ success: true, data: { trip: dto } });
  } catch (err) {
    next(err);
  }
}

/**
 * Cập nhật phần chỉnh sửa thủ công của người dùng (`userEdits` và `status`).
 * Không bao giờ chạm tới `aiGenerated`.
 */
export async function updateTripEditsController(
  req: Request,
  res: Response<ApiResponse<{ trip: TripDTO }>>,
  next: NextFunction
): Promise<void> {
  try {
    const trip = await assertTripOwnership(String(req.params.id ?? ""), req.user!.id);
    const body = req.body as {
      status?: "draft" | "comparing" | "planned" | "completed";
      customTitle?: string | null;
      coverImageUrl?: string | null;
      startDate?: string | null;
      endDate?: string | null;
      personalNotes?: string;
      manualItineraryMarkdown?: string | null;
      preferManualItinerary?: boolean;
      checklist?: Array<{
        id: string;
        label: string;
        category: "booking" | "packing" | "document" | "other";
        completed: boolean;
      }>;
      actualExpenses?: Array<{
        id: string;
        category: string;
        title: string;
        amountVnd: number;
        paidBy: string;
        spentAt?: string;
      }>;
    };

    if (body.status !== undefined) trip.status = body.status;
    if (body.customTitle !== undefined) trip.userEdits.customTitle = body.customTitle;
    if (body.coverImageUrl !== undefined) trip.userEdits.coverImageUrl = body.coverImageUrl;
    if (body.startDate !== undefined) {
      trip.userEdits.startDate = body.startDate ? new Date(body.startDate) : null;
    }
    if (body.endDate !== undefined) {
      trip.userEdits.endDate = body.endDate ? new Date(body.endDate) : null;
    }
    if (body.personalNotes !== undefined) trip.userEdits.personalNotes = body.personalNotes;
    if (body.manualItineraryMarkdown !== undefined) {
      trip.userEdits.manualItineraryMarkdown = body.manualItineraryMarkdown;
    }
    if (body.preferManualItinerary !== undefined) {
      trip.userEdits.preferManualItinerary = body.preferManualItinerary;
    }
    if (body.checklist !== undefined) {
      trip.userEdits.checklist = body.checklist;
    }
    if (body.actualExpenses !== undefined) {
      trip.userEdits.actualExpenses = body.actualExpenses.map((e) => ({
        id: e.id,
        category: e.category,
        title: e.title,
        amountVnd: e.amountVnd,
        paidBy: e.paidBy,
        spentAt: e.spentAt ? new Date(e.spentAt) : new Date(),
      }));
    }

    trip.markModified("userEdits");
    await trip.save();

    res.status(200).json({
      success: true,
      data: { trip: toTripDTO(trip) },
    });
  } catch (err) {
    next(err);
  }
}

export async function toggleShareTripController(
  req: Request,
  res: Response<ApiResponse<{ trip: TripDTO }>>,
  next: NextFunction
): Promise<void> {
  try {
    const trip = await assertTripOwnership(String(req.params.id ?? ""), req.user!.id);
    const { isPublic } = req.body as { isPublic: boolean };

    trip.sharing.isPublic = isPublic;
    if (isPublic && !trip.sharing.shareSlug) {
      trip.sharing.shareSlug = generateShareSlug(trip.userEdits.customTitle ?? trip.destination);
    }
    trip.markModified("sharing");
    await trip.save();

    res.status(200).json({
      success: true,
      data: { trip: toTripDTO(trip) },
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteTripController(
  req: Request,
  res: Response<ApiResponse<{ deleted: boolean }>>,
  next: NextFunction
): Promise<void> {
  try {
    const trip = await assertTripOwnership(String(req.params.id ?? ""), req.user!.id);
    await TripModel.deleteOne({ _id: trip._id });
    res.status(200).json({
      success: true,
      data: { deleted: true },
    });
  } catch (err) {
    next(err);
  }
}

export async function getPublicSharedTripController(
  req: Request,
  res: Response<ApiResponse<{ trip: TripDTO }>>,
  next: NextFunction
): Promise<void> {
  try {
    const shareSlug = String(req.params.shareSlug ?? "").trim();
    const trip = await TripModel.findOne({
      "sharing.shareSlug": shareSlug,
      "sharing.isPublic": true,
    });
    if (!trip) {
      throw new AppError(
        404,
        "SHARED_TRIP_NOT_FOUND",
        "Không tìm thấy chuyến đi được chia sẻ hoặc chủ sở hữu đã tắt chia sẻ."
      );
    }

    const dto = toTripDTO(trip);
    // Ẩn danh sách chi tiêu thực tế cá nhân khi chia sẻ công khai
    dto.userEdits.actualExpenses = [];

    res.status(200).json({
      success: true,
      data: { trip: dto },
    });
  } catch (err) {
    next(err);
  }
}
