import type { NextFunction, Request, Response } from "express";
import type { ZodTypeAny } from "zod";
import { AppError } from "./errorHandler.js";

export function validateBody(schema: ZodTypeAny) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const flattened = result.error.flatten();
      const firstFieldError = Object.values(flattened.fieldErrors).flat()[0];
      const firstFormError = flattened.formErrors[0];
      next(
        new AppError(
          400,
          "VALIDATION_ERROR",
          firstFieldError || firstFormError || "Dữ liệu đầu vào không hợp lệ.",
          flattened
        )
      );
      return;
    }
    req.body = result.data;
    next();
  };
}

export function validateQuery(schema: ZodTypeAny) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
      next(
        new AppError(
          400,
          "VALIDATION_ERROR",
          "Tham số truy vấn không hợp lệ.",
          result.error.flatten()
        )
      );
      return;
    }
    res.locals.validatedQuery = result.data;
    next();
  };
}
