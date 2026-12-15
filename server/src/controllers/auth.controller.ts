import type { NextFunction, Request, Response } from "express";
import { env } from "../config/env.js";
import { AppError } from "../middleware/errorHandler.js";
import {
  getUserById,
  loginUser,
  logoutUser,
  refreshUserSession,
  registerUser,
  updateUserProfile,
} from "../services/auth.service.js";
import type { ApiResponse, AuthResponseData, UserDTO } from "../types/contracts.js";

const REFRESH_COOKIE_NAME = "tripmate_refresh_token";

function setRefreshCookie(res: Response, token: string): void {
  const isProd = env.NODE_ENV === "production";
  res.cookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: isProd ? "none" : "lax",
    secure: isProd,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: "/api/auth",
  });
}

export async function registerController(
  req: Request,
  res: Response<ApiResponse<AuthResponseData>>,
  next: NextFunction
): Promise<void> {
  try {
    const { data, refreshToken } = await registerUser(req.body);
    setRefreshCookie(res, refreshToken);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function loginController(
  req: Request,
  res: Response<ApiResponse<AuthResponseData>>,
  next: NextFunction
): Promise<void> {
  try {
    const { data, refreshToken } = await loginUser(req.body);
    setRefreshCookie(res, refreshToken);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function refreshController(
  req: Request,
  res: Response<ApiResponse<AuthResponseData>>,
  next: NextFunction
): Promise<void> {
  try {
    const cookieToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    if (!cookieToken) {
      throw new AppError(401, "NO_REFRESH_TOKEN", "Không tìm thấy phiên làm mới, vui lòng đăng nhập lại.");
    }
    const { data, refreshToken } = await refreshUserSession(cookieToken);
    setRefreshCookie(res, refreshToken);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function logoutController(
  req: Request,
  res: Response<ApiResponse<{ message: string }>>,
  next: NextFunction
): Promise<void> {
  try {
    if (req.user?.id) {
      await logoutUser(req.user.id);
    }
    const isProd = env.NODE_ENV === "production";
    res.clearCookie(REFRESH_COOKIE_NAME, {
      httpOnly: true,
      sameSite: isProd ? "none" : "lax",
      secure: isProd,
      path: "/api/auth",
    });
    res.status(200).json({
      success: true,
      data: { message: "Đã đăng xuất thành công." },
    });
  } catch (err) {
    next(err);
  }
}

export async function meController(
  req: Request,
  res: Response<ApiResponse<{ user: UserDTO }>>,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user?.id) {
      throw new AppError(401, "UNAUTHORIZED", "Vui lòng đăng nhập.");
    }
    const user = await getUserById(req.user.id);
    res.status(200).json({ success: true, data: { user } });
  } catch (err) {
    next(err);
  }
}

export async function updateProfileController(
  req: Request,
  res: Response<ApiResponse<{ user: UserDTO }>>,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user?.id) {
      throw new AppError(401, "UNAUTHORIZED", "Vui lòng đăng nhập.");
    }
    const user = await updateUserProfile(req.user.id, req.body);
    res.status(200).json({ success: true, data: { user } });
  } catch (err) {
    next(err);
  }
}
