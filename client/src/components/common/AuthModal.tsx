import React, { useState } from "react";
import { Loader2, X } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useLanguage } from "../../context/LanguageContext";
import { extractErrorMessage } from "../../utils/format";

export const AuthModal: React.FC = () => {
  const { authModal, closeAuthModal, openAuthModal, login, register } = useAuth();
  const { t } = useLanguage();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  if (!authModal.open) return null;

  const isRegister = authModal.mode === "register";

  const switchMode = (nextMode: "login" | "register") => {
    setError("");
    openAuthModal(nextMode, authModal.reason, authModal.onSuccess);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      if (isRegister) {
        await register(fullName, email, password);
      } else {
        await login(email, password);
      }
      setFullName("");
      setEmail("");
      setPassword("");
    } catch (err) {
      setError(
        extractErrorMessage(
          err,
          t(
            "Không thể xác thực tài khoản, vui lòng kiểm tra lại.",
            "Authentication failed. Please check your credentials."
          )
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      style={{ backgroundColor: "rgba(17, 43, 32, 0.56)" }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={closeAuthModal}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md rounded-2xl border border-cream-200 bg-cream-50 p-6 shadow-editorial-lg animate-fade-up sm:p-8"
      >
        <button
          type="button"
          onClick={closeAuthModal}
          aria-label="Đóng hộp thoại"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-xl border border-cream-200 bg-white text-ink-600 hover:text-forest-950"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-5 flex items-center gap-2.5">
          <img
            src="/images/logo.png"
            alt="TripMate Vietnam"
            className="h-9 w-9 rounded-full object-cover shadow-sm"
          />
          <span className="font-display font-bold text-forest-950">
            {t("TripMate Việt Nam", "TripMate Vietnam")}
          </span>
        </div>

        {/* 2 Tabs: Đăng nhập | Đăng ký */}
        <div
          role="tablist"
          aria-label={t("Chọn chế độ tài khoản", "Account mode")}
          className="mb-5 grid grid-cols-2 border-b border-cream-200"
        >
          <button
            type="button"
            role="tab"
            aria-selected={!isRegister}
            onClick={() => switchMode("login")}
            className={`-mb-px border-b-2 pb-2.5 text-sm font-semibold transition ${
              !isRegister
                ? "border-forest-900 text-forest-950"
                : "border-transparent text-ink-600 hover:text-forest-900"
            }`}
          >
            {t("Đăng nhập", "Sign in")}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={isRegister}
            onClick={() => switchMode("register")}
            className={`-mb-px border-b-2 pb-2.5 text-sm font-semibold transition ${
              isRegister
                ? "border-forest-900 text-forest-950"
                : "border-transparent text-ink-600 hover:text-forest-900"
            }`}
          >
            {t("Đăng ký", "Sign up")}
          </button>
        </div>

        <h2
          id="auth-modal-title"
          className="mb-1.5 font-display text-2xl font-bold text-forest-950"
        >
          {isRegister
            ? t("Tạo tài khoản mới", "Create a new account")
            : t("Chào mừng quay trở lại", "Welcome back")}
        </h2>
        <p className="mb-5 text-sm text-ink-600">
          {authModal.reason ||
            (isRegister
              ? t(
                  "Lưu lịch trình, checklist hành lý và hồ sơ du lịch cá nhân của riêng bạn.",
                  "Save itineraries, packing checklists, and your personal travel profile."
                )
              : t(
                  "Đăng nhập để tiếp tục quản lý các chuyến đi và điểm đến yêu thích.",
                  "Sign in to manage your saved trips and favorite destinations."
                ))}
        </p>

        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {isRegister && (
            <div>
              <label
                htmlFor="auth-fullname"
                className="mb-1.5 block text-xs font-semibold text-ink-600"
              >
                {t("Họ và tên", "Full name")}
              </label>
              <input
                id="auth-fullname"
                type="text"
                required
                minLength={2}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={t("Nguyễn Minh", "Alex Nguyen")}
                className="w-full rounded-xl border border-cream-300 bg-white px-3.5 py-2.5 text-sm text-ink-900 focus:border-forest-900 focus:outline-none"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="auth-email"
              className="mb-1.5 block text-xs font-semibold text-ink-600"
            >
              {t("Địa chỉ email", "Email address")}
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t("ban@example.com", "you@example.com")}
              className="w-full rounded-xl border border-cream-300 bg-white px-3.5 py-2.5 text-sm text-ink-900 focus:border-forest-900 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="mb-1.5 block text-xs font-semibold text-ink-600"
            >
              {t("Mật khẩu", "Password")}
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t("Tối thiểu 6 ký tự", "At least 6 characters")}
              className="w-full rounded-xl border border-cream-300 bg-white px-3.5 py-2.5 text-sm text-ink-900 focus:border-forest-900 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-forest-900 py-3 text-sm font-semibold text-cream-50 transition-all hover:bg-forest-800 active:scale-[0.98] disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {isRegister
              ? t("Đăng ký & Lưu phiên hiện tại", "Sign up & Save session")
              : t("Đăng nhập ngay", "Sign in now")}
          </button>
        </form>
      </div>
    </div>
  );
};
