import type { NextFunction, Request, Response } from "express";
import { Types } from "mongoose";
import { AppError } from "../middleware/errorHandler.js";
import { FavoriteModel } from "../models/Favorite.model.js";
import {
  filterDestinations,
  getDestinationById,
} from "../services/destinationCatalog.service.js";
import type { ApiResponse, DestinationDTO, MacroRegion } from "../types/contracts.js";

export async function listDestinationsController(
  req: Request,
  res: Response<
    ApiResponse<{
      items: DestinationDTO[];
      total: number;
      page: number;
      limit: number;
      totalPages: number;
      availableTags: string[];
    }>
  >,
  next: NextFunction
): Promise<void> {
  try {
    const query = (res.locals.validatedQuery ?? {}) as {
      search?: string;
      macroRegion?: MacroRegion;
      region?: string;
      tag?: string;
      month?: number;
      page?: number;
      limit?: number;
    };

    let favoriteIds: Set<string> | undefined;
    if (req.user?.id) {
      const favs = await FavoriteModel.find({ userId: new Types.ObjectId(req.user.id) })
        .select("destinationId")
        .lean();
      favoriteIds = new Set(favs.map((f) => f.destinationId));
    }

    const result = filterDestinations({ ...query, favoriteIds });
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function getDestinationController(
  req: Request,
  res: Response<ApiResponse<{ destination: DestinationDTO }>>,
  next: NextFunction
): Promise<void> {
  try {
    const id = String(req.params.id ?? "").trim();
    const dest = getDestinationById(id);
    if (!dest) {
      throw new AppError(404, "DESTINATION_NOT_FOUND", "Không tìm thấy địa điểm yêu cầu.");
    }

    let isFavorite = false;
    if (req.user?.id) {
      const fav = await FavoriteModel.findOne({
        userId: new Types.ObjectId(req.user.id),
        destinationId: dest.id,
      }).lean();
      isFavorite = Boolean(fav);
    }

    res.status(200).json({
      success: true,
      data: {
        destination: {
          ...dest,
          isFavorite,
        },
      },
    });
  } catch (err) {
    next(err);
  }
}
