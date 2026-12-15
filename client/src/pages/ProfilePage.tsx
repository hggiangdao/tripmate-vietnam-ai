import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Check, Heart, MapPin, Save, Trash2, User } from "lucide-react";
import { favoritesApi } from "../api/endpoints";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { AtmosphericBackdrop } from "../components/common/AtmosphericBackdrop";
import type { FavoriteDTO } from "../types/api";
import { extractErrorMessage, formatVND } from "../utils/format";

const ORIGIN_PRESETS = [
  "TP.HCM",
  "Hà Nội",
  "Đà Nẵng",
  "Cần Thơ",
  "Buôn Ma Thuột",
  "Đồng Tháp",
  "Nha Trang",
];

const STYLE_OPTIONS = [
  { id: "biển", label: "Biển đảo" },
  { id: "núi", label: "Núi rừng" },
  { id: "săn mây", label: "Săn mây" },
  { id: "nghỉ dưỡng", label: "Nghỉ dưỡng" },
  { id: "ẩm thực", label: "Ẩm thực" },
  { id: "văn hóa", label: "Văn hóa & Di sản" },
  { id: "chill", label: "Chill & Café" },
  { id: "sông nước", label: "Sông nước" },
  { id: "phượt", label: "Khám phá & Phượt" },
];

const AVOID_OPTIONS = [
  "mưa bão",
  "di chuyển quá xa",
  "quá đông đúc",
  "leo núi nặng",
];

export const ProfilePage: React.FC = () => {
  const { user, loading: authLoading, openAuthModal, updateProfile } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState("");
  const [defaultOrigin, setDefaultOrigin] = useState("TP.HCM");
  const [defaultTravelers, setDefaultTravelers] = useState(2);
  const [typicalBudgetVnd, setTypicalBudgetVnd] = useState(8000000);
  const [favoriteStyles, setFavoriteStyles] = useState<string[]>([]);
  const [preferredTransport, setPreferredTransport] = useState("linh hoạt");
  const [preferredAccommodation, setPreferredAccommodation] = useState("linh hoạt");
  const [avoidConditions, setAvoidConditions] = useState<string[]>([]);

  const [favorites, setFavorites] = useState<FavoriteDTO[]>([]);
  const [loadingFavs, setLoadingFavs] = useState(false);

  const [saving, setSaving] = useState(false);
  const [savedOk, setSavedOk] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setFullName(user.fullName);
    setDefaultOrigin(user.travelProfile.defaultOrigin || "TP.HCM");
    setDefaultTravelers(user.travelProfile.defaultTravelers || 2);
    setTypicalBudgetVnd(user.travelProfile.typicalBudgetVnd || 8000000);
    setFavoriteStyles(user.travelProfile.favoriteStyles ?? []);
    setPreferredTransport(user.travelProfile.preferredTransport || "linh hoạt");
    setPreferredAccommodation(
      user.travelProfile.preferredAccommodation || "linh hoạt"
    );
    setAvoidConditions(user.travelProfile.avoidConditions ?? []);

    setLoadingFavs(true);
    favoritesApi
      .list()
      .then(setFavorites)
      .catch(() => {
        // non-blocking
      })
      .finally(() => setLoadingFavs(false));
  }, [user]);

  const toggleItem = (
    list: string[],
    value: string,
    setter: (next: string[]) => void
  ) => {
    if (list.includes(value)) {
      setter(list.filter((i) => i !== value));
    } else {
      setter([...list, value]);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedOk(false);
    try {
      await updateProfile({
        fullName: fullName.trim(),
        travelProfile: {
          defaultOrigin: defaultOrigin.trim() || "TP.HCM",
          defaultTravelers: Math.max(1, Math.min(20, Number(defaultTravelers) || 2)),
          typicalBudgetVnd: Math.max(500000, Number(typicalBudgetVnd) || 8000000),
          favoriteStyles,
          preferredTransport,
          preferredAccommodation,
          avoidConditions,
        },
      });
      setSavedOk(true);
      window.setTimeout(() => setSavedOk(false), 3000);
    } catch (err) {
      setError(extractErrorMessage(err, "Không thể cập nhật hồ sơ cá nhân."));
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveFavorite = async (destinationId: string) => {
    try {
      await favoritesApi.remove(destinationId);
      setFavorites((prev) => prev.filter((f) => f.destinationId !== destinationId));
    } catch {
      // ignore
    }
  };

  if (!authLoading && !user) {
    return (
      <div className="relative flex min-h-[calc(100vh-72px)] items-center justify-center px-5 py-16">
        <AtmosphericBackdrop image="/images/fallbacks/mekong-river.jpg" />
        <div
          style={{ backgroundColor: "#F7F3EC" }}
          className="relative z-10 max-w-lg rounded-[26px] border border-cream-200 p-10 text-center shadow-editorial-lg"
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-forest-100 text-forest-900">
            <User className="h-6 w-6" />
          </div>
          <h1 className="mt-5 font-display text-3xl font-bold text-forest-950">
            {t("Hồ sơ du lịch cá nhân", "Personal Travel Profile")}
          </h1>
          <p className="mt-3 text-sm text-ink-600">
            {t(
              "Đăng nhập để lưu điểm xuất phát mặc định, ngân sách quen thuộc và gu du lịch cho các lần lập kế hoạch sau.",
              "Sign in to save your default departure city, typical budget, and travel preferences for future trips."
            )}
          </p>
          <button
            type="button"
            onClick={() => openAuthModal("login")}
            className="mt-6 min-h-[44px] rounded-full bg-forest-900 px-6 py-2.5 text-sm font-semibold text-cream-50 hover:bg-forest-800"
          >
            {t("Đăng nhập ngay", "Sign in now")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-[calc(100vh-72px)] overflow-x-clip">
      <AtmosphericBackdrop image="/images/fallbacks/mekong-river.jpg" />

      <div className="relative z-10 mx-auto max-w-[1280px] px-5 py-10 pb-16 sm:px-8 sm:py-12">
        <div
          style={{ borderBottom: "1px solid rgba(255, 255, 255, 0.16)" }}
          className="pb-6"
        >
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#E7E2D8]">
            Cá nhân hóa trải nghiệm
          </p>
          <h1
            className="mt-1.5 font-display text-3xl font-bold text-white sm:text-4xl"
            style={{ textShadow: "0 4px 20px rgba(10, 24, 18, 0.35)" }}
          >
            Hồ sơ du lịch của bạn
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#EFECE6]">
            Các thông tin này sẽ tự điền làm ngữ cảnh mặc định mỗi khi bạn trò chuyện với trợ lý AI.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left: Clean Ivory-Beige 2-Section Profile Form */}
          <form
            onSubmit={handleSave}
            style={{ backgroundColor: "#F7F3EC" }}
            className="space-y-8 rounded-[24px] border border-cream-200 p-6 shadow-editorial-lg sm:p-8 lg:col-span-7"
          >
            {/* Section 1 */}
            <div className="space-y-4">
              <h2 className="font-display text-lg font-bold text-forest-950">
                1. Thông tin cơ bản
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-ink-600">
                    Họ và tên
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-cream-300 bg-white px-3.5 py-2.5 text-sm text-ink-900 focus:border-forest-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-ink-600">
                    Email đăng nhập
                  </label>
                  <input
                    type="email"
                    disabled
                    value={user?.email ?? ""}
                    className="mt-1.5 w-full rounded-xl border border-cream-200 bg-cream-100 px-3.5 py-2.5 text-sm text-ink-400"
                  />
                </div>
              </div>
            </div>

            {/* Section 2 */}
            <div className="space-y-5 border-t border-cream-200 pt-7">
              <div>
                <h2 className="font-display text-lg font-bold text-forest-950">
                  2. Sở thích mặc định cho trợ lý AI
                </h2>
                <p className="mt-1 text-xs text-ink-600">
                  Giúp AI gợi ý đúng nơi xuất phát, mức chi tiêu và phong cách bạn hay chọn.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-ink-600">
                  Điểm xuất phát mặc định
                </label>
                <input
                  type="text"
                  value={defaultOrigin}
                  onChange={(e) => setDefaultOrigin(e.target.value)}
                  placeholder="VD: TP.HCM, Hà Nội, Đồng Tháp, Buôn Ma Thuột..."
                  className="mt-1.5 w-full rounded-xl border border-cream-300 bg-white px-3.5 py-2.5 text-sm text-ink-900 focus:border-forest-900 focus:outline-none"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {ORIGIN_PRESETS.map((city) => (
                    <button
                      key={city}
                      type="button"
                      onClick={() => setDefaultOrigin(city)}
                      className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                        defaultOrigin === city
                          ? "bg-forest-900 text-cream-50"
                          : "border border-cream-200 bg-white text-ink-600 hover:border-forest-900"
                      }`}
                    >
                      {city}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-ink-600">
                    Số người đi quen thuộc
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={defaultTravelers}
                    onChange={(e) => setDefaultTravelers(Number(e.target.value))}
                    className="mt-1.5 w-full rounded-xl border border-cream-300 bg-white px-3.5 py-2.5 text-sm tabular-nums text-ink-900 focus:border-forest-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-ink-600">
                    Ngân sách quen thuộc ({formatVND(typicalBudgetVnd)})
                  </label>
                  <input
                    type="number"
                    min={500000}
                    step={500000}
                    value={typicalBudgetVnd}
                    onChange={(e) => setTypicalBudgetVnd(Number(e.target.value))}
                    className="mt-1.5 w-full rounded-xl border border-cream-300 bg-white px-3.5 py-2.5 text-sm tabular-nums text-ink-900 focus:border-forest-900 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-ink-600">
                    Phương tiện ưu tiên
                  </label>
                  <select
                    value={preferredTransport}
                    onChange={(e) => setPreferredTransport(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-cream-300 bg-white px-3.5 py-2.5 text-sm text-ink-900 focus:border-forest-900 focus:outline-none"
                  >
                    <option value="linh hoạt">Linh hoạt theo khoảng cách</option>
                    <option value="máy bay">Ưu tiên máy bay (tiết kiệm thời gian)</option>
                    <option value="tàu hỏa">Ưu tiên tàu hỏa (ngắm cảnh, êm ái)</option>
                    <option value="xe khách">Xe khách giường nằm / Limousine</option>
                    <option value="xe tự lái">Ô tô / Xe máy tự lái</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-ink-600">
                    Phong cách lưu trú
                  </label>
                  <select
                    value={preferredAccommodation}
                    onChange={(e) => setPreferredAccommodation(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-cream-300 bg-white px-3.5 py-2.5 text-sm text-ink-900 focus:border-forest-900 focus:outline-none"
                  >
                    <option value="linh hoạt">Linh hoạt theo ngân sách</option>
                    <option value="homestay">Homestay gần gũi, tiết kiệm</option>
                    <option value="khách sạn 3-4 sao">Khách sạn Boutique 3–4★</option>
                    <option value="resort">Resort 4–5★ nghỉ dưỡng</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-ink-600">
                  Gu trải nghiệm yêu thích
                </label>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {STYLE_OPTIONS.map((style) => {
                    const selected = favoriteStyles.includes(style.id);
                    return (
                      <button
                        key={style.id}
                        type="button"
                        onClick={() =>
                          toggleItem(favoriteStyles, style.id, setFavoriteStyles)
                        }
                        className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                          selected
                            ? "bg-forest-900 text-cream-50"
                            : "border border-cream-300 bg-white text-ink-600 hover:border-forest-900"
                        }`}
                      >
                        {selected && <Check className="h-3.5 w-3.5" />}
                        {style.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-ink-600">
                  Điều kiện muốn tránh
                </label>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {AVOID_OPTIONS.map((cond) => {
                    const selected = avoidConditions.includes(cond);
                    return (
                      <button
                        key={cond}
                        type="button"
                        onClick={() =>
                          toggleItem(avoidConditions, cond, setAvoidConditions)
                        }
                        className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                          selected
                            ? "bg-terracotta-600 text-white"
                            : "border border-cream-300 bg-white text-ink-600 hover:border-forest-900"
                        }`}
                      >
                        {selected && <Check className="h-3.5 w-3.5" />}
                        {cond}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            )}

            {savedOk && (
              <div className="rounded-xl bg-forest-100 px-4 py-3 text-sm font-medium text-forest-950">
                Đã cập nhật Hồ sơ du lịch thành công!
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-forest-900 px-7 py-2.5 text-sm font-semibold text-cream-50 transition hover:bg-forest-800 disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {saving ? "Đang lưu hồ sơ..." : "Lưu Hồ sơ du lịch"}
            </button>
          </form>

          {/* Right: Saved Favorite Destinations */}
          <aside
            style={{ backgroundColor: "#F7F3EC" }}
            className="rounded-[24px] border border-cream-200 p-6 shadow-editorial-lg lg:col-span-5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Heart className="h-5 w-5 fill-terracotta-600 text-terracotta-600" />
                <h2 className="font-display text-xl font-bold text-forest-950">
                  Điểm đến yêu thích
                </h2>
              </div>
              <Link
                to="/explore"
                className="text-xs font-semibold text-forest-800 hover:underline"
              >
                Khám phá thêm →
              </Link>
            </div>

            {loadingFavs ? (
              <div className="mt-5 space-y-3">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-16 animate-pulse rounded-xl bg-cream-200" />
                ))}
              </div>
            ) : favorites.length === 0 ? (
              <div className="mt-6 rounded-2xl border border-dashed border-cream-300 bg-white p-6 text-center">
                <p className="text-sm text-ink-600">
                  Bạn chưa thả tim điểm đến nào. Hãy dạo quanh 65 địa danh Việt Nam để lưu những nơi muốn ghé thăm.
                </p>
                <Link
                  to="/explore"
                  className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-forest-900 px-5 py-2 text-xs font-semibold text-cream-50"
                >
                  Khám phá 65 điểm đến
                </Link>
              </div>
            ) : (
              <ul className="mt-5 divide-y divide-cream-200">
                {favorites.map((fav) => (
                  <li
                    key={fav.id}
                    className="flex items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-forest-950">
                        {fav.destination}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1 text-xs text-ink-600">
                        <MapPin className="h-3 w-3 text-terracotta-600" />
                        {fav.region}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          navigate("/planner", {
                            state: {
                              initialPrompt: `Tôi ở ${defaultOrigin}, muốn đi ${fav.destination} cho ${defaultTravelers} người, ngân sách khoảng ${formatVND(typicalBudgetVnd)}, hãy đề xuất 3 gói phù hợp giúp tôi.`,
                            },
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-full bg-forest-900 px-3 py-1.5 text-[11px] font-semibold text-cream-50 hover:bg-forest-800"
                      >
                        Lập lịch
                        <ArrowRight className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleRemoveFavorite(fav.destinationId)}
                        aria-label={`Bỏ thích ${fav.destination}`}
                        className="rounded-full p-1.5 text-ink-400 hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
};
