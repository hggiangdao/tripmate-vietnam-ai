import type { NextFunction, Request, Response } from "express";
import mongoose from "mongoose";
import type { ApiResponse } from "../types/contracts.js";

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(statusCode: number, code: string, message: string, details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export function notFoundHandler(_req: Request, res: Response<ApiResponse<never>>): void {
  res.status(404).json({
    success: false,
    error: {
      code: "NOT_FOUND",
      message: "Không tìm thấy đường dẫn API yêu cầu.",
    },
  });
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response<ApiResponse<never>>,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
        ...(err.details ? { details: err.details } : {}),
      },
    });
    return;
  }

  if (err instanceof mongoose.Error.CastError) {
    res.status(400).json({
      success: false,
      error: {
        code: "INVALID_ID",
        message: "Định dạng mã định danh (ID) không hợp lệ.",
      },
    });
    return;
  }

  // Mongo duplicate key (E11000)
  if (typeof err === "object" && err !== null && "code" in err && (err as { code?: number }).code === 11000) {
    res.status(409).json({
      success: false,
      error: {
        code: "DUPLICATE_RESOURCE",
        message: "Dữ liệu đã tồn tại trong hệ thống.",
      },
    });
    return;
  }

  console.error("[Server Unhandled Error]", err);
  res.status(500).json({
    success: false,
    error: {
      code: "INTERNAL_SERVER_ERROR",
      message: "Đã xảy ra lỗi hệ thống, vui lòng thử lại sau.",
    },
  });
}
