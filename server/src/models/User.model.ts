import mongoose, { Document, Schema } from "mongoose";
import type { TravelProfile, UserDTO } from "../types/contracts.js";

export interface IUserDocument extends Document {
  email: string;
  passwordHash: string;
  fullName: string;
  avatarUrl: string | null;
  travelProfile: TravelProfile;
  refreshTokenHash: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const travelProfileSchema = new Schema<TravelProfile>(
  {
    defaultOrigin: { type: String, default: "TP.HCM", trim: true },
    defaultTravelers: { type: Number, default: 2, min: 1, max: 30 },
    typicalBudgetVnd: { type: Number, default: 8_000_000, min: 300_000 },
    favoriteStyles: { type: [String], default: [] },
    preferredTransport: { type: String, default: "linh hoạt", trim: true },
    preferredAccommodation: { type: String, default: "boutique", trim: true },
    avoidConditions: { type: [String], default: ["mưa bão"] },
  },
  { _id: false }
);

const userSchema = new Schema<IUserDocument>(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    fullName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    avatarUrl: {
      type: String,
      default: null,
    },
    travelProfile: {
      type: travelProfileSchema,
      default: () => ({}),
    },
    refreshTokenHash: {
      type: String,
      default: null,
      select: false,
    },
  },
  {
    timestamps: true,
  }
);

export function toUserDTO(doc: IUserDocument): UserDTO {
  return {
    id: String(doc._id),
    email: doc.email,
    fullName: doc.fullName,
    avatarUrl: doc.avatarUrl,
    travelProfile: {
      defaultOrigin: doc.travelProfile?.defaultOrigin ?? "TP.HCM",
      defaultTravelers: doc.travelProfile?.defaultTravelers ?? 2,
      typicalBudgetVnd: doc.travelProfile?.typicalBudgetVnd ?? 8_000_000,
      favoriteStyles: doc.travelProfile?.favoriteStyles ?? [],
      preferredTransport: doc.travelProfile?.preferredTransport ?? "linh hoạt",
      preferredAccommodation: doc.travelProfile?.preferredAccommodation ?? "boutique",
      avoidConditions: doc.travelProfile?.avoidConditions ?? ["mưa bão"],
    },
    createdAt: doc.createdAt.toISOString(),
  };
}

export const UserModel = mongoose.model<IUserDocument>("User", userSchema);
