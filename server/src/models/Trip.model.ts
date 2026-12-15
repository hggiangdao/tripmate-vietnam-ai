import mongoose, { Document, Schema, Types } from "mongoose";
import {
  resolveDestinationImages,
} from "../data/destinationImages.js";
import type {
  ChecklistItemDTO,
  ExpenseItemDTO,
  FilteredOutDestinationDTO,
  PackageTier,
  TravelPackageDTO,
  TripDTO,
  TripRequirementsDTO,
  TripStage,
  TripStatus,
} from "../types/contracts.js";

export interface IAIRevision {
  itineraryMarkdown: string;
  selectedTier: PackageTier | null;
  estimatedTotalVnd: number | null;
  createdAt: Date;
}

export interface ITripDocument extends Document {
  userId: Types.ObjectId;
  aiThreadId: string;
  destinationId: string | null;
  destination: string | null;
  region: string | null;
  status: TripStatus;
  aiGenerated: {
    stage: TripStage;
    requirements: TripRequirementsDTO | Record<string, unknown>;
    packages: TravelPackageDTO[];
    selectedPackage: TravelPackageDTO | null;
    filteredOut: FilteredOutDestinationDTO[];
    itineraryMarkdown: string;
    agentTrace: string[];
    lastSyncedAt: Date;
  };
  aiRevisionHistory: IAIRevision[];
  userEdits: {
    customTitle: string | null;
    coverImageUrl: string | null;
    startDate: Date | null;
    endDate: Date | null;
    personalNotes: string;
    manualItineraryMarkdown: string | null;
    preferManualItinerary: boolean;
    checklist: ChecklistItemDTO[];
    actualExpenses: Array<{
      id: string;
      category: string;
      title: string;
      amountVnd: number;
      paidBy: string;
      spentAt: Date;
    }>;
  };
  sharing: {
    isPublic: boolean;
    shareSlug: string | null;
  };
  createdAt: Date;
  updatedAt: Date;
}

const checklistSchema = new Schema(
  {
    id: { type: String, required: true },
    label: { type: String, required: true, trim: true, maxlength: 200 },
    category: {
      type: String,
      enum: ["booking", "packing", "document", "other"],
      default: "other",
    },
    completed: { type: Boolean, default: false },
  },
  { _id: false }
);

const expenseSchema = new Schema(
  {
    id: { type: String, required: true },
    category: { type: String, required: true, trim: true, maxlength: 80 },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    amountVnd: { type: Number, required: true, min: 0 },
    paidBy: { type: String, default: "", trim: true, maxlength: 80 },
    spentAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const revisionSchema = new Schema<IAIRevision>(
  {
    itineraryMarkdown: { type: String, default: "" },
    selectedTier: { type: String, default: null },
    estimatedTotalVnd: { type: Number, default: null },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const tripSchema = new Schema<ITripDocument>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    aiThreadId: {
      type: String,
      required: true,
      trim: true,
    },
    destinationId: { type: String, default: null, trim: true },
    destination: { type: String, default: null, trim: true },
    region: { type: String, default: null, trim: true },
    status: {
      type: String,
      enum: ["draft", "comparing", "planned", "completed"],
      default: "draft",
    },
    aiGenerated: {
      stage: {
        type: String,
        enum: ["collecting_info", "awaiting_package_choice", "itinerary_ready"],
        default: "collecting_info",
      },
      requirements: { type: Schema.Types.Mixed, default: () => ({}) },
      packages: { type: [Schema.Types.Mixed], default: () => [] },
      selectedPackage: { type: Schema.Types.Mixed, default: null },
      filteredOut: { type: [Schema.Types.Mixed], default: () => [] },
      itineraryMarkdown: { type: String, default: "" },
      agentTrace: { type: [String], default: () => [] },
      lastSyncedAt: { type: Date, default: Date.now },
    },
    aiRevisionHistory: {
      type: [revisionSchema],
      default: () => [],
    },
    userEdits: {
      customTitle: { type: String, default: null, trim: true, maxlength: 140 },
      coverImageUrl: { type: String, default: null },
      startDate: { type: Date, default: null },
      endDate: { type: Date, default: null },
      personalNotes: { type: String, default: "", maxlength: 5000 },
      manualItineraryMarkdown: { type: String, default: null },
      preferManualItinerary: { type: Boolean, default: false },
      checklist: { type: [checklistSchema], default: () => [] },
      actualExpenses: { type: [expenseSchema], default: () => [] },
    },
    sharing: {
      isPublic: { type: Boolean, default: false },
      shareSlug: { type: String, default: null },
    },
  },
  {
    timestamps: true,
  }
);

tripSchema.index({ userId: 1, updatedAt: -1 });
tripSchema.index({ userId: 1, aiThreadId: 1 }, { unique: true });
tripSchema.index({ destination: 1, region: 1 });
tripSchema.index(
  { "sharing.shareSlug": 1 },
  {
    unique: true,
    partialFilterExpression: { "sharing.shareSlug": { $type: "string" } },
  }
);

export function toTripDTO(doc: ITripDocument): TripDTO {
  const actualExpenses: ExpenseItemDTO[] = (doc.userEdits?.actualExpenses ?? []).map((e) => ({
    id: e.id,
    category: e.category,
    title: e.title,
    amountVnd: e.amountVnd,
    paidBy: e.paidBy,
    spentAt: e.spentAt instanceof Date ? e.spentAt.toISOString() : String(e.spentAt),
  }));

  const resolvedDestId =
    doc.destinationId ??
    doc.aiGenerated?.selectedPackage?.destination_id ??
    doc.aiGenerated?.packages?.[1]?.destination_id ??
    doc.aiGenerated?.packages?.[0]?.destination_id ??
    null;

  const resolvedImgs = resolveDestinationImages(resolvedDestId, doc.region, []);
  const customCover = doc.userEdits?.coverImageUrl ?? null;
  const coverImages = customCover
    ? [customCover, ...resolvedImgs.images.filter((u) => u !== customCover)]
    : resolvedImgs.images;

  return {
    id: String(doc._id),
    aiThreadId: doc.aiThreadId,
    destinationId: doc.destinationId,
    destination: doc.destination,
    region: doc.region,
    status: doc.status,
    coverImages,
    aiGenerated: {
      stage: doc.aiGenerated.stage,
      requirements: doc.aiGenerated.requirements ?? {},
      packages: doc.aiGenerated.packages ?? [],
      selectedPackage: doc.aiGenerated.selectedPackage ?? null,
      filteredOut: doc.aiGenerated.filteredOut ?? [],
      itineraryMarkdown: doc.aiGenerated.itineraryMarkdown ?? "",
      agentTrace: doc.aiGenerated.agentTrace ?? [],
      lastSyncedAt:
        doc.aiGenerated.lastSyncedAt instanceof Date
          ? doc.aiGenerated.lastSyncedAt.toISOString()
          : new Date().toISOString(),
    },
    userEdits: {
      customTitle: doc.userEdits?.customTitle ?? null,
      coverImageUrl: customCover ?? resolvedImgs.imageUrl,
      startDate: doc.userEdits?.startDate ? doc.userEdits.startDate.toISOString() : null,
      endDate: doc.userEdits?.endDate ? doc.userEdits.endDate.toISOString() : null,
      personalNotes: doc.userEdits?.personalNotes ?? "",
      manualItineraryMarkdown: doc.userEdits?.manualItineraryMarkdown ?? null,
      preferManualItinerary: doc.userEdits?.preferManualItinerary ?? false,
      checklist: doc.userEdits?.checklist ?? [],
      actualExpenses,
    },
    sharing: {
      isPublic: doc.sharing?.isPublic ?? false,
      shareSlug: doc.sharing?.shareSlug ?? null,
    },
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export const TripModel = mongoose.model<ITripDocument>("Trip", tripSchema);
