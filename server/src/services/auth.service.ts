import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import jwt, { type SignOptions } from "jsonwebtoken";
import { env } from "../config/env.js";
import { AppError } from "../middleware/errorHandler.js";
import { type IUserDocument, UserModel, toUserDTO } from "../models/User.model.js";
import type { AuthResponseData, TravelProfile, UserDTO } from "../types/contracts.js";

const BCRYPT_ROUNDS = 10;

function hashRefreshToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function signAccessToken(user: IUserDocument): string {
  const options: SignOptions = {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as SignOptions["expiresIn"],
  };
  return jwt.sign({ sub: String(user._id), email: user.email }, env.JWT_ACCESS_SECRET, options);
}

function signRefreshToken(user: IUserDocument): string {
  const options: SignOptions = {
    expiresIn: env.JWT_REFRESH_EXPIRES_IN as SignOptions["expiresIn"],
  };
  return jwt.sign({ sub: String(user._id), email: user.email }, env.JWT_REFRESH_SECRET, options);
}

export async function registerUser(input: {
  email: string;
  password: string;
  fullName: string;
}): Promise<{ data: AuthResponseData; refreshToken: string }> {
  const normalizedEmail = input.email.trim().toLowerCase();
  const existing = await UserModel.findOne({ email: normalizedEmail }).lean();
  if (existing) {
    throw new AppError(409, "EMAIL_ALREADY_EXISTS", "Email này đã được đăng ký tài khoản.");
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  const user = await UserModel.create({
    email: normalizedEmail,
    passwordHash,
    fullName: input.fullName.trim(),
  });

  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  user.refreshTokenHash = hashRefreshToken(refreshToken);
  await user.save();

  return {
    data: {
      user: toUserDTO(user),
      accessToken,
    },
    refreshToken,
  };
}

export async function loginUser(input: {
  email: string;
  password: string;
}): Promise<{ data: AuthResponseData; refreshToken: string }> {
  const normalizedEmail = input.email.trim().toLowerCase();
  const user = await UserModel.findOne({ email: normalizedEmail }).select("+passwordHash +refreshTokenHash");
  if (!user) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Email hoặc mật khẩu không chính xác.");
  }

  const valid = await bcrypt.compare(input.password, user.passwordHash);
  if (!valid) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Email hoặc mật khẩu không chính xác.");
  }

  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  user.refreshTokenHash = hashRefreshToken(refreshToken);
  await user.save();

  return {
    data: {
      user: toUserDTO(user),
      accessToken,
    },
    refreshToken,
  };
}

export async function refreshUserSession(
  rawRefreshToken: string
): Promise<{ data: AuthResponseData; refreshToken: string }> {
  let decoded: { sub?: string; email?: string };
  try {
    decoded = jwt.verify(rawRefreshToken, env.JWT_REFRESH_SECRET) as { sub?: string; email?: string };
  } catch {
    throw new AppError(401, "INVALID_REFRESH_TOKEN", "Phiên làm mới không hợp lệ hoặc đã hết hạn.");
  }

  if (!decoded.sub) {
    throw new AppError(401, "INVALID_REFRESH_TOKEN", "Token làm mới không hợp lệ.");
  }

  const user = await UserModel.findById(decoded.sub).select("+refreshTokenHash");
  if (!user || !user.refreshTokenHash) {
    throw new AppError(401, "SESSION_REVOKED", "Phiên đăng nhập đã bị thu hồi, vui lòng đăng nhập lại.");
  }

  const incomingHash = hashRefreshToken(rawRefreshToken);
  if (incomingHash !== user.refreshTokenHash) {
    throw new AppError(401, "SESSION_REVOKED", "Token làm mới không khớp, vui lòng đăng nhập lại.");
  }

  const accessToken = signAccessToken(user);
  const newRefreshToken = signRefreshToken(user);
  user.refreshTokenHash = hashRefreshToken(newRefreshToken);
  await user.save();

  return {
    data: {
      user: toUserDTO(user),
      accessToken,
    },
    refreshToken: newRefreshToken,
  };
}

export async function logoutUser(userId: string): Promise<void> {
  await UserModel.findByIdAndUpdate(userId, { refreshTokenHash: null });
}

export async function getUserById(userId: string): Promise<UserDTO> {
  const user = await UserModel.findById(userId);
  if (!user) {
    throw new AppError(404, "USER_NOT_FOUND", "Không tìm thấy thông tin người dùng.");
  }
  return toUserDTO(user);
}

export async function updateUserProfile(
  userId: string,
  updates: {
    fullName?: string;
    avatarUrl?: string | null;
    travelProfile?: Partial<TravelProfile>;
  }
): Promise<UserDTO> {
  const user = await UserModel.findById(userId);
  if (!user) {
    throw new AppError(404, "USER_NOT_FOUND", "Không tìm thấy người dùng.");
  }

  if (updates.fullName !== undefined) {
    user.fullName = updates.fullName;
  }
  if (updates.avatarUrl !== undefined) {
    user.avatarUrl = updates.avatarUrl;
  }
  if (updates.travelProfile) {
    user.travelProfile = {
      ...user.travelProfile,
      ...updates.travelProfile,
    };
  }

  await user.save();
  return toUserDTO(user);
}
