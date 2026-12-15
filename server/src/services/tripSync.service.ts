import crypto from "node:crypto";
import { Types } from "mongoose";
import { AppError } from "../middleware/errorHandler.js";
import { type ITripDocument, TripModel, toTripDTO } from "../models/Trip.model.js";
import type {
  AIServiceChatResponse,
  TripDTO,
  TripStatus,
} from "../types/contracts.js";
import { getDestinationById } from "./destinationCatalog.service.js";

function deriveStatus(ai: AIServiceChatResponse, currentStatus?: TripStatus): TripStatus {
  if (currentStatus === "completed") {
    return "completed";
  }
  if (ai.stage === "itinerary_ready") {
    return "planned";
  }
  if (ai.stage === "awaiting_package_choice") {
    return "comparing";
  }
  return "draft";
}

function resolveDestinationMeta(ai: AIServiceChatResponse): {
  destinationId: string | null;
  destination: string | null;
  region: string | null;
} {
  const pkg = ai.selected_package ?? ai.packages?.[1] ?? ai.packages?.[0] ?? null;
  if (!pkg) {
    return { destinationId: null, destination: null, region: null };
  }
  const dest = getDestinationById(pkg.destination_id);
  return {
    destinationId: pkg.destination_id,
    destination: pkg.destination_name,
    region: dest?.region ?? pkg.province ?? null,
  };
}

/**
 * Đồng bộ dữ liệu từ ai_service vào MongoDB Trip:
 * CHỈ cập nhật nhánh `aiGenerated` và `aiRevisionHistory`.
 * TUYỆT ĐỐI KHÔNG ghi đè `userEdits` (tên tùy chỉnh, checklist, ghi chú, chi tiêu thực tế, lịch trình tự sửa tay).
 */
export async function syncAIToTrip(
  userId: string,
  ai: AIServiceChatResponse,
  existingTrip?: ITripDocument | null
): Promise<TripDTO> {
  const userObjId = new Types.ObjectId(userId);
  let trip =
    existingTrip ??
    (await TripModel.findOne({ userId: userObjId, aiThreadId: ai.thread_id }));

  const meta = resolveDestinationMeta(ai);

  if (!trip) {
    trip = new TripModel({
      userId: userObjId,
      aiThreadId: ai.thread_id,
      destinationId: meta.destinationId,
      destination: meta.destination,
      region: meta.region,
      status: deriveStatus(ai),
      aiGenerated: {
        stage: ai.stage,
        requirements: ai.requirements,
        packages: ai.packages,
        selectedPackage: ai.selected_package,
        filteredOut: ai.filtered_out,
        itineraryMarkdown: ai.itinerary_markdown,
        agentTrace: ai.agent_trace,
        lastSyncedAt: new Date(),
      },
      aiRevisionHistory: ai.itinerary_markdown
        ? [
            {
              itineraryMarkdown: ai.itinerary_markdown,
              selectedTier: ai.selected_package?.tier ?? null,
              estimatedTotalVnd: ai.selected_package?.estimated_total_vnd ?? null,
              createdAt: new Date(),
            },
          ]
        : [],
    });
    await trip.save();
    return toTripDTO(trip);
  }

  // Lưu lịch sử phiên bản AI cũ trước khi cập nhật aiGenerated mới (giữ tối đa 5 bản)
  const prevMarkdown = trip.aiGenerated?.itineraryMarkdown ?? "";
  if (ai.itinerary_markdown && ai.itinerary_markdown !== prevMarkdown) {
    trip.aiRevisionHistory.push({
      itineraryMarkdown: ai.itinerary_markdown,
      selectedTier: ai.selected_package?.tier ?? null,
      estimatedTotalVnd: ai.selected_package?.estimated_total_vnd ?? null,
      createdAt: new Date(),
    });
    if (trip.aiRevisionHistory.length > 5) {
      trip.aiRevisionHistory = trip.aiRevisionHistory.slice(-5);
    }
  }

  // CHỈ cập nhật metadata + aiGenerated; giữ nguyên 100% trip.userEdits
  if (meta.destinationId) trip.destinationId = meta.destinationId;
  if (meta.destination) trip.destination = meta.destination;
  if (meta.region) trip.region = meta.region;
  trip.status = deriveStatus(ai, trip.status);

  trip.aiGenerated = {
    stage: ai.stage,
    requirements: ai.requirements,
    packages: ai.packages,
    selectedPackage: ai.selected_package,
    filteredOut: ai.filtered_out,
    itineraryMarkdown: ai.itinerary_markdown,
    agentTrace: ai.agent_trace,
    lastSyncedAt: new Date(),
  };

  trip.markModified("aiGenerated");
  await trip.save();
  return toTripDTO(trip);
}

export async function assertTripOwnership(
  tripId: string,
  userId: string
): Promise<ITripDocument> {
  if (!Types.ObjectId.isValid(tripId)) {
    throw new AppError(400, "INVALID_ID", "Mã chuyến đi không hợp lệ.");
  }
  const trip = await TripModel.findById(tripId);
  if (!trip) {
    throw new AppError(404, "TRIP_NOT_FOUND", "Không tìm thấy chuyến đi.");
  }
  if (String(trip.userId) !== userId) {
    throw new AppError(403, "FORBIDDEN", "Bạn không có quyền truy cập chuyến đi này.");
  }
  return trip;
}

export function generateShareSlug(destination: string | null): string {
  const base = (destination || "chuyen-di")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 24);
  const rand = crypto.randomBytes(3).toString("hex");
  return `${base || "trip"}-${rand}`;
}
