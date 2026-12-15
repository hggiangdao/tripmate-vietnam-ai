import mongoose, { Document, Schema, Types } from "mongoose";
import type { FavoriteDTO } from "../types/contracts.js";

export interface IFavoriteDocument extends Document {
  userId: Types.ObjectId;
  destinationId: string;
  destination: string;
  region: string;
  note: string;
  createdAt: Date;
}

const favoriteSchema = new Schema<IFavoriteDocument>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    destinationId: {
      type: String,
      required: true,
      trim: true,
    },
    destination: {
      type: String,
      required: true,
      trim: true,
    },
    region: {
      type: String,
      required: true,
      trim: true,
    },
    note: {
      type: String,
      default: "",
      maxlength: 300,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

favoriteSchema.index({ userId: 1, destinationId: 1 }, { unique: true });
favoriteSchema.index({ userId: 1, region: 1, createdAt: -1 });
favoriteSchema.index({ destination: 1 });

export function toFavoriteDTO(doc: IFavoriteDocument): FavoriteDTO {
  return {
    id: String(doc._id),
    destinationId: doc.destinationId,
    destination: doc.destination,
    region: doc.region,
    note: doc.note,
    createdAt: doc.createdAt.toISOString(),
  };
}

export const FavoriteModel = mongoose.model<IFavoriteDocument>("Favorite", favoriteSchema);
