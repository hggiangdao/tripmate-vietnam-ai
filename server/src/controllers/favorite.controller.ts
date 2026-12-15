import type { NextFunction, Request, Response } from "express";
import { Types } from "mongoose";
import { AppError } from "../middleware/errorHandler.js";
import { FavoriteModel, toFavoriteDTO } from "../models/Favorite.model.js";
import { getDestinationById } from "../services/destinationCatalog.service.js";
import type { ApiResponse, FavoriteDTO } from "../types/contracts.js";

export async function listFavoritesController(
  req: Request,
  res: Response<ApiResponse<{ favorites: FavoriteDTO[] }>>,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const docs = await FavoriteModel.find({ userId: new Types.ObjectId(userId) })
      .sort({ createdAt: -1 });
    res.status(200).json({
      success: true,
      data: { favorites: docs.map(toFavoriteDTO) },
    });
  } catch (err) {
    next(err);
  }
}

export async function addFavoriteController(
  req: Request,
  res: Response<ApiResponse<{ favorite: FavoriteDTO }>>,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const destinationId = String(req.params.destinationId ?? "").trim();
    const dest = getDestinationById(destinationId);
    if (!dest) {
      throw new AppError(404, "DESTINATION_NOT_FOUND", "Điểm đến không tồn tại trong hệ thống.");
    }

    const note = (req.body as { note?: string })?.note ?? "";
    const fav = await FavoriteModel.findOneAndUpdate(
      { userId: new Types.ObjectId(userId), destinationId: dest.id },
      {
        $set: {
          destination: dest.name,
          region: dest.region,
          note,
        },
      },
      { new: true, upsert: true }
    );

    res.status(201).json({
      success: true,
      data: { favorite: toFavoriteDTO(fav) },
    });
  } catch (err) {
    next(err);
  }
}

export async function removeFavoriteController(
  req: Request,
  res: Response<ApiResponse<{ removed: boolean }>>,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const destinationId = String(req.params.destinationId ?? "").trim();
    await FavoriteModel.deleteOne({
      userId: new Types.ObjectId(userId),
      destinationId,
    });
    res.status(200).json({
      success: true,
      data: { removed: true },
    });
  } catch (err) {
    next(err);
  }
}
