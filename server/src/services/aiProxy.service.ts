import axios, { AxiosError } from "axios";
import { env } from "../config/env.js";
import { AppError } from "../middleware/errorHandler.js";
import type {
  AIServiceChatRequest,
  AIServiceChatResponse,
} from "../types/contracts.js";

const aiHttp = axios.create({
  baseURL: env.AI_SERVICE_URL,
  timeout: 65_000,
  headers: {
    "Content-Type": "application/json",
  },
});

function mapAIError(err: unknown): AppError {
  if (err instanceof AppError) {
    return err;
  }
  if (err instanceof AxiosError) {
    if (err.code === "ECONNREFUSED" || err.code === "ENOTFOUND" || !err.response) {
      return new AppError(
        503,
        "AI_SERVICE_UNAVAILABLE",
        "Dịch vụ AI (cổng 8000) hiện chưa khởi động hoặc tạm thời không phản hồi."
      );
    }
    const status = err.response.status;
    const remoteMsg =
      (err.response.data as { error?: string } | undefined)?.error ??
      "Dịch vụ AI trả về lỗi khi xử lý yêu cầu.";
    return new AppError(status >= 400 && status < 500 ? status : 502, "AI_SERVICE_ERROR", remoteMsg);
  }
  return new AppError(502, "AI_SERVICE_ERROR", "Không thể kết nối tới dịch vụ AI.");
}

export const aiProxyService = {
  async sendChat(payload: AIServiceChatRequest): Promise<AIServiceChatResponse> {
    try {
      const { data } = await aiHttp.post<AIServiceChatResponse>("/api/chat", payload);
      if (!data.success) {
        throw new AppError(502, "AI_SERVICE_ERROR", data.error || "AI Service xử lý thất bại.");
      }
      return data;
    } catch (err) {
      throw mapAIError(err);
    }
  },

  async getSession(threadId: string): Promise<AIServiceChatResponse> {
    try {
      const { data } = await aiHttp.get<AIServiceChatResponse>(
        `/api/session/${encodeURIComponent(threadId)}`
      );
      return data;
    } catch (err) {
      throw mapAIError(err);
    }
  },

  async resetSession(threadId?: string | null): Promise<AIServiceChatResponse> {
    try {
      const { data } = await aiHttp.post<AIServiceChatResponse>("/api/session/reset", {
        thread_id: threadId ?? null,
      });
      return data;
    } catch (err) {
      throw mapAIError(err);
    }
  },

  async checkHealth(): Promise<{ online: boolean; version?: string }> {
    try {
      const { data } = await aiHttp.get<{ status?: string; version?: string }>("/health", {
        timeout: 3000,
      });
      return { online: data.status === "ok", version: data.version };
    } catch {
      return { online: false };
    }
  },
};
