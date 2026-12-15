import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  CalendarDays,
  CheckCircle2,
  Compass,
  Luggage,
  MessageSquare,
  Plus,
  Share2,
  Trash2,
  Wallet,
} from "lucide-react";
import { tripsApi } from "../api/endpoints";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { AtmosphericBackdrop } from "../components/common/AtmosphericBackdrop";
import { DestinationGalleryCarousel } from "../components/common/DestinationGalleryCarousel";
import type { TripDTO, TripStatus } from "../types/api";
import {
  extractErrorMessage,
  formatDateVi,
  formatVND,
  getRegionFallbackImage,
} from "../utils/format";

const STATUS_LABEL: Record<TripStatus, string> = {
  draft: "Bản nháp",
  comparing: "Đang so sánh 3 gói",
  planned: "Đã chốt lịch trình",
  completed: "Đã hoàn thành",
};

function formatTripSchedule(startDate: string | null, durationDays?: number | null): string {
  const durationLabel = durationDays
    ? `${durationDays} ngày ${Math.max(1, durationDays - 1)} đêm`
    : null;
  if (startDate && durationLabel) {
    return `${formatDateVi(startDate)} • ${durationDays} ngày`;
  }
  if (startDate) {
    return formatDateVi(startDate);
  }
  return durationLabel ?? "Chưa chọn ngày";
}

export const MyTripsPage: React.FC = () => {
  const { user, loading: authLoading, openAuthModal } = useAuth();
  const { t } = useLanguage();
  const [trips, setTrips] = useState<TripDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    tripsApi
      .list()
      .then((list) => setTrips(list))
      .catch((err) =>
        setError(extractErrorMessage(err, "Không thể tải danh sách chuyến đi của bạn."))
      )
      .finally(() => setLoading(false));
  }, [authLoading, user]);

  const handleDelete = async (id: string, title: string) => {
    if (!window.confirm(`Bạn có chắc muốn xóa chuyến đi "${title}" không?`)) {
      return;
    }
    setDeletingId(id);
    try {
      await tripsApi.remove(id);
      setTrips((prev) => prev.filter((t) => t.id !== id));
    } catch (err) {
      setError(extractErrorMessage(err, "Xóa chuyến đi thất bại."));
    } finally {
      setDeletingId(null);
    }
  };

  if (!authLoading && !user) {
    return (
      <div className="relative flex min-h-[calc(100vh-72px)] items-center justify-center overflow-x-clip px-5 py-16">
        <AtmosphericBackdrop image="/images/fallbacks/heritage-town.jpg" />
        <div
          style={{ backgroundColor: "#F7F3EC" }}
          className="relative z-10 mx-auto max-w-lg rounded-[26px] border border-cream-200 p-8 text-center shadow-editorial-lg sm:p-10"
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-forest-100 text-forest-900">
            <Luggage className="h-6 w-6" />
          </div>
          <h1 className="mt-5 font-display text-3xl font-bold text-forest-950">
            {t("Lưu trữ & quản lý mọi chuyến đi của bạn", "Save & manage all your trips")}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-ink-600">
            {t(
              "Đăng nhập để lưu lịch trình, tự chỉnh sửa tay, chuẩn bị checklist hành lý, ghi chép chi tiêu và chia sẻ link cho bạn bè.",
              "Sign in to save itineraries, make manual edits, manage packing checklists, split expenses, and share links with friends."
            )}
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => openAuthModal("login")}
              className="min-h-[44px] rounded-full bg-forest-900 px-6 py-2.5 text-sm font-semibold text-cream-50 transition hover:bg-forest-800"
            >
              {t("Đăng nhập ngay", "Sign in now")}
            </button>
            <button
              type="button"
              onClick={() => openAuthModal("register")}
              className="min-h-[44px] rounded-full border border-cream-300 bg-white px-6 py-2.5 text-sm font-semibold text-forest-950 transition hover:border-forest-900"
            >
              {t("Tạo tài khoản miễn phí", "Create free account")}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-[calc(100vh-72px)] overflow-x-clip">
      <AtmosphericBackdrop image="/images/fallbacks/heritage-town.jpg" />

      <div className="relative z-10 mx-auto max-w-[1280px] px-5 py-10 sm:px-8 sm:py-12">
        <div
          style={{ borderBottom: "1px solid rgba(255, 255, 255, 0.16)" }}
          className="flex flex-wrap items-end justify-between gap-4 pb-6"
        >
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#E7E2D8]">
              {t("Kho hành trình cá nhân", "Personal itinerary library")}
            </p>
            <h1
              className="mt-1.5 font-display text-3xl font-bold text-white sm:text-4xl"
              style={{ textShadow: "0 4px 20px rgba(10, 24, 18, 0.35)" }}
            >
              {t("Chuyến đi của tôi", "My Trips")}
            </h1>
            <p className="mt-2 text-sm text-[#EFECE6]">
              {t(
                "Quản lý lịch trình, checklist chuẩn bị, chi tiêu thực tế và đường dẫn chia sẻ.",
                "Manage itineraries, packing checklists, actual expenses, group splits, and share links."
              )}
            </p>
          </div>
          <Link
            to="/planner"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-cream-50 px-5 py-2.5 text-sm font-semibold text-forest-950 shadow-lg transition hover:-translate-y-0.5 hover:bg-white"
          >
            <Plus className="h-4 w-4" />
            {t("Lập chuyến đi mới", "Plan a new trip")}
          </Link>
        </div>

        {error && (
          <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                style={{ backgroundColor: "rgba(255, 255, 255, 0.12)" }}
                className="h-[360px] animate-pulse rounded-[22px]"
              />
            ))}
          </div>
        ) : trips.length === 0 ? (
          <div
            style={{ backgroundColor: "#F7F3EC" }}
            className="mx-auto mt-10 max-w-lg rounded-[26px] border border-cream-200 p-10 text-center shadow-editorial-lg"
          >
            <Compass className="mx-auto h-10 w-10 text-terracotta-600" />
            <h2 className="mt-4 font-display text-2xl font-bold text-forest-950">
              {t("Bạn chưa có chuyến đi nào được lưu", "No saved trips yet")}
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-ink-600">
              {t(
                "Hãy mô tả chuyến đi mong muốn với trợ lý AI — lịch trình sẽ tự động lưu lại vào đây ngay khi bạn tạo.",
                "Describe your ideal trip to the AI Planner — your itinerary will automatically be saved here."
              )}
            </p>
            <Link
              to="/planner"
              className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-forest-900 px-6 py-2.5 text-sm font-semibold text-cream-50 transition hover:bg-forest-800"
            >
              <Plus className="h-4 w-4" />
              {t("Bắt đầu lập kế hoạch ngay", "Start planning now")}
            </Link>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {trips.map((trip) => {
              const title =
                trip.userEdits.customTitle ||
                (trip.destination
                  ? `Hành trình ${trip.destination}`
                  : "Chuyến đi Việt Nam đang lên kế hoạch");
              const statusText = STATUS_LABEL[trip.status];
              const duration = trip.aiGenerated.requirements.duration_days;
              const estimatedVnd =
                trip.aiGenerated.selectedPackage?.estimated_total_vnd ??
                trip.aiGenerated.requirements.budget_vnd ??
                null;
              const checklistTotal = trip.userEdits.checklist.length;
              const checklistDone = trip.userEdits.checklist.filter(
                (item) => item.completed
              ).length;
              const fallbackImg = getRegionFallbackImage(trip.region, trip.destination);
              const coverSrc = trip.userEdits.coverImageUrl || fallbackImg;
              const coverSlides =
                trip.coverImages && trip.coverImages.length > 0
                  ? trip.coverImages
                  : [coverSrc];

              return (
                <article
                  key={trip.id}
                  style={{ backgroundColor: "#F7F3EC" }}
                  className="group flex flex-col overflow-hidden rounded-[22px] border border-cream-200 shadow-editorial-lg transition-all duration-300 hover:-translate-y-1"
                >
                  <Link
                    to={`/trips/${trip.id}`}
                    className="relative block h-48 overflow-hidden"
                  >
                    <DestinationGalleryCarousel
                      images={coverSlides}
                      fallbackSrc={fallbackImg}
                      alt={title}
                      region={trip.region ?? undefined}
                      size="compact"
                      indicatorPosition="bottom-center"
                      className="h-full w-full"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0"
                      style={{
                        background:
                          "linear-gradient(180deg, rgba(12, 29, 22, 0.32) 0%, rgba(12, 29, 22, 0) 55%, rgba(12, 29, 22, 0.45) 100%)",
                      }}
                    />
                    <div className="absolute left-3.5 top-3.5 flex items-center gap-2">
                      <span
                        style={{
                          backgroundColor: "rgba(12, 29, 22, 0.56)",
                          backdropFilter: "blur(10px)",
                          WebkitBackdropFilter: "blur(10px)",
                          border: "1px solid rgba(255, 255, 255, 0.22)",
                        }}
                        className="rounded-full px-3 py-1 text-[11px] font-medium text-white"
                      >
                        {statusText}
                      </span>
                      {trip.sharing.isPublic && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-cream-50 px-2.5 py-1 text-[11px] font-semibold text-forest-950">
                          <Share2 className="h-3 w-3" />
                          Công khai
                        </span>
                      )}
                    </div>
                  </Link>

                  <div className="flex flex-1 flex-col p-5">
                    <Link
                      to={`/trips/${trip.id}`}
                      className="font-display text-xl font-bold text-forest-950 transition group-hover:text-forest-700"
                    >
                      {title}
                    </Link>
                    {trip.aiGenerated.selectedPackage && (
                      <p className="mt-1 text-xs font-medium text-terracotta-700">
                        {trip.aiGenerated.selectedPackage.tier_label} ·{" "}
                        {trip.aiGenerated.selectedPackage.destination_name}
                      </p>
                    )}

                    <div className="mt-4 space-y-2 text-xs text-ink-600">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5">
                          <CalendarDays className="h-3.5 w-3.5 text-forest-700" />
                          Thời gian
                        </span>
                        <span className="font-medium text-ink-900">
                          {formatTripSchedule(trip.userEdits.startDate, duration)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5">
                          <Wallet className="h-3.5 w-3.5 text-terracotta-600" />
                          Chi phí dự kiến
                        </span>
                        <span className="font-semibold tabular-nums text-forest-950">
                          {formatVND(estimatedVnd)}
                        </span>
                      </div>

                      {checklistTotal > 0 && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5">
                            <CheckCircle2 className="h-3.5 w-3.5 text-forest-700" />
                            Checklist hành lý
                          </span>
                          <span className="font-medium tabular-nums text-ink-900">
                            {checklistDone}/{checklistTotal} mục
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="mt-auto flex items-center gap-2 border-t border-cream-200 pt-4">
                      <Link
                        to={`/trips/${trip.id}`}
                        className="inline-flex min-h-[40px] flex-1 items-center justify-center rounded-full bg-forest-900 px-4 py-2 text-xs font-semibold text-cream-50 transition hover:bg-forest-800"
                      >
                        Xem &amp; Quản lý
                      </Link>
                      <Link
                        to={`/planner?tripId=${trip.id}`}
                        title="Tiếp tục trao đổi với AI"
                        className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-full border border-cream-300 bg-white px-3.5 py-2 text-xs font-semibold text-forest-950 transition hover:border-forest-900"
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                        AI
                      </Link>
                      <button
                        type="button"
                        disabled={deletingId === trip.id}
                        onClick={() => void handleDelete(trip.id, title)}
                        aria-label={`Xóa ${title}`}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-cream-300 bg-white text-ink-400 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
