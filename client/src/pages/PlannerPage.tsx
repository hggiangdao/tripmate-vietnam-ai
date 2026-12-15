import React, { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowUp,
  BookmarkCheck,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Loader2,
  MapPin,
  Pencil,
  RotateCcw,
  UserCheck,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { aiApi, destinationsApi, tripsApi } from "../api/endpoints";
import {
  getGuestThreadId,
  setGuestThreadId,
  useAuth,
} from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { AtmosphericBackdrop } from "../components/common/AtmosphericBackdrop";
import {
  PackageCompareGrid,
  type ResolvedDestinationMedia,
} from "../components/planner/PackageCompareGrid";
import { ItineraryWorkspace } from "../components/planner/ItineraryWorkspace";
import type {
  AIChatMessageDTO,
  AIServiceChatResponse,
  DestinationDTO,
  FilteredOutDestinationDTO,
  PackageTier,
  TravelPackageDTO,
  TripDTO,
  TripRequirementsDTO,
  TripStage,
} from "../types/api";
import {
  extractErrorMessage,
  formatVNDShort,
  getRegionFallbackImage,
  renderMarkdownHtml,
} from "../utils/format";

const STARTER_PROMPTS_VI = [
  "Tôi ở TP.HCM, muốn đi biển nghỉ dưỡng 3 ngày 2 đêm cho 2 người, ngân sách khoảng 8 triệu",
  "Xuất phát từ Hà Nội đi núi săn mây 4 ngày 3 đêm, thích chụp ảnh và đồ ăn địa phương, khoảng 10 triệu",
  "Từ Cần Thơ muốn đi Đà Lạt hoặc Măng Đen 3 ngày 2 đêm, thích không khí mát mẻ, yên tĩnh",
  "Đi Sa Pa từ Đồng Tháp 5 ngày 4 đêm cho 2 người, ngân sách 15-20 triệu, so sánh giúp máy bay và tàu hỏa",
];

const STARTER_PROMPTS_EN = [
  "Departing from Ho Chi Minh City, looking for a 3-day beach getaway for 2 people, budget around 8 million VND",
  "From Hanoi to the northern mountains for 4 days, love cloud hunting, photography and local food, around 10 million VND",
  "From Can Tho to Da Lat or Mang Den for 3 days, cool climate and peaceful pine-forest cafes",
  "From Dong Thap to Sa Pa for 5 days for 2 people, budget 15–20 million VND, compare flights vs train",
];

const PROGRESS_STEPS_VI = [
  "Đang đọc nhu cầu và điều kiện chuyến đi của bạn...",
  "Đang kiểm tra dự báo thời tiết và thời gian di chuyển thực tế...",
  "Đang cân đối ngân sách để đóng gói 3 phương án tối ưu...",
  "Đang sắp xếp lịch trình từng buổi và gợi ý địa điểm thực tế...",
];

const PROGRESS_STEPS_EN = [
  "Reading your travel preferences and requirements...",
  "Checking live weather forecasts and realistic travel times...",
  "Balancing your budget across 3 tailored packages...",
  "Building your day-by-day itinerary with real local spots...",
];

const EMPTY_REQUIREMENTS: Partial<TripRequirementsDTO> = {};

interface PlannerLocationState {
  initialPrompt?: string;
}

export const PlannerPage: React.FC = () => {
  const { user, openAuthModal } = useAuth();
  const { lang, isEn, t } = useLanguage();
  const starterPrompts = isEn ? STARTER_PROMPTS_EN : STARTER_PROMPTS_VI;
  const progressSteps = isEn ? PROGRESS_STEPS_EN : PROGRESS_STEPS_VI;
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTripId = searchParams.get("tripId");

  const [tripId, setTripId] = useState<string | null>(initialTripId);
  const [threadId, setThreadId] = useState<string | null>(null);
  const [stage, setStage] = useState<TripStage>("collecting_info");
  const [requirements, setRequirements] =
    useState<Partial<TripRequirementsDTO>>(EMPTY_REQUIREMENTS);
  const [packages, setPackages] = useState<TravelPackageDTO[]>([]);
  const [selectedPackage, setSelectedPackage] = useState<TravelPackageDTO | null>(null);
  const [filteredOut, setFilteredOut] = useState<FilteredOutDestinationDTO[]>([]);
  const [itineraryMarkdown, setItineraryMarkdown] = useState<string>("");
  const [messages, setMessages] = useState<AIChatMessageDTO[]>([]);

  const [manualItineraryMarkdown, setManualItineraryMarkdown] = useState<string | null>(
    null
  );
  const [preferManualItinerary, setPreferManualItinerary] = useState<boolean>(false);
  const [savingManual, setSavingManual] = useState(false);

  const [input, setInput] = useState("");
  const [useTravelProfile, setUseTravelProfile] = useState<boolean>(true);
  const [sending, setSending] = useState(false);
  const [loadingSession, setLoadingSession] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [progressIdx, setProgressIdx] = useState(0);
  const [showPackagesWhileReady, setShowPackagesWhileReady] = useState(false);
  const [catalogById, setCatalogById] = useState<Record<string, DestinationDTO>>({});
  const [editingStrip, setEditingStrip] = useState(false);
  const [draftOrigin, setDraftOrigin] = useState("");
  const [draftDays, setDraftDays] = useState<number>(3);
  const [draftBudgetM, setDraftBudgetM] = useState<string>("8");
  const [draftTravelers, setDraftTravelers] = useState<number>(2);

  const openStripEditor = () => {
    setDraftOrigin(requirements.origin ?? "");
    setDraftDays(requirements.duration_days ?? 3);
    setDraftBudgetM(
      requirements.budget_vnd
        ? String(Math.round((requirements.budget_vnd / 1_000_000) * 10) / 10)
        : "8"
    );
    setDraftTravelers(requirements.travelers ?? 2);
    setEditingStrip(true);
  };

  const handleApplyStrip = (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;
    const originVal = draftOrigin.trim();
    const daysVal = Math.max(1, Math.min(14, Math.round(draftDays || 2)));
    const budgetVal = parseFloat(draftBudgetM.replace(",", "."));
    const travelersVal = Math.max(1, Math.min(20, Math.round(draftTravelers || 2)));

    const partsVi: string[] = [];
    const partsEn: string[] = [];
    if (originVal) {
      partsVi.push(`xuất phát từ ${originVal}`);
      partsEn.push(`departing from ${originVal}`);
    }
    partsVi.push(`đi ${daysVal} ngày`);
    partsEn.push(`${daysVal} days`);
    partsVi.push(`${travelersVal} người`);
    partsEn.push(`${travelersVal} travelers`);
    if (Number.isFinite(budgetVal) && budgetVal >= 0.5) {
      partsVi.push(`ngân sách ${budgetVal} triệu`);
      partsEn.push(`budget ${budgetVal} million VND`);
    }
    const prompt = isEn
      ? `Update trip details: ${partsEn.join(", ")}. Please recalculate.`
      : `Cập nhật lại thông tin chuyến đi: ${partsVi.join(", ")}.`;
    setEditingStrip(false);
    void sendMessage(prompt);
  };

  useEffect(() => {
    let active = true;
    destinationsApi
      .list({ limit: 100 })
      .then((res) => {
        if (!active) return;
        const map: Record<string, DestinationDTO> = {};
        for (const item of res.items) {
          map[item.id.toLowerCase()] = item;
          map[item.name.toLowerCase()] = item;
        }
        setCatalogById(map);
      })
      .catch(() => {
        // fallback gracefully to regional fallbacks if catalog not fetched
      });
    return () => {
      active = false;
    };
  }, []);

  const resolveDestinationMedia = useCallback(
    (destinationId: string, destinationName: string): ResolvedDestinationMedia => {
      const hit =
        catalogById[(destinationId || "").toLowerCase()] ??
        catalogById[(destinationName || "").toLowerCase()];
      if (hit) {
        const imgs = hit.images && hit.images.length > 0 ? hit.images : [hit.imageUrl];
        return {
          images: imgs,
          fallbackSrc: hit.fallbackImageUrl,
          region: hit.region,
        };
      }
      const fb = getRegionFallbackImage(null, destinationName);
      return {
        images: [fb],
        fallbackSrc: fb,
      };
    },
    [catalogById]
  );

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const autoSentPromptRef = useRef<string | null>(null);

  const applyAIResponse = useCallback(
    (ai: AIServiceChatResponse, nextTripId?: string | null) => {
      setThreadId(ai.thread_id);
      setStage(ai.stage);
      setRequirements(ai.requirements ?? EMPTY_REQUIREMENTS);
      setPackages(ai.packages ?? []);
      setSelectedPackage(ai.selected_package ?? null);
      setFilteredOut(ai.filtered_out ?? []);
      setItineraryMarkdown(ai.itinerary_markdown ?? "");
      if (ai.messages && ai.messages.length > 0) {
        setMessages(ai.messages);
      }
      if (nextTripId !== undefined) {
        setTripId(nextTripId);
      }
      if (!user && ai.thread_id) {
        setGuestThreadId(ai.thread_id);
      }
    },
    [user]
  );

  useEffect(() => {
    if (!sending) {
      setProgressIdx(0);
      return;
    }
    const timer = window.setInterval(() => {
      setProgressIdx((prev) => (prev + 1) % PROGRESS_STEPS_VI.length);
    }, 2400);
    return () => window.clearInterval(timer);
  }, [sending]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, sending]);

  const sendMessage = useCallback(
    async (
      messageText: string,
      selectedTier?: PackageTier | null,
      overrideThreadId?: string | null,
      overrideTripId?: string | null
    ) => {
      const trimmed = messageText.trim();
      if (!trimmed && !selectedTier) return;
      if (sending) return;

      setErrorMsg(null);
      setSending(true);

      const optimisticText =
        trimmed ||
        (selectedTier === "budget"
          ? t(
              "Tôi chọn Gói Tiết kiệm, hãy lập lịch trình chi tiết giúp tôi.",
              "I choose the Budget Package — please generate the detailed day-by-day itinerary."
            )
          : selectedTier === "balanced"
          ? t(
              "Tôi chọn Gói Cân bằng, hãy lập lịch trình chi tiết giúp tôi.",
              "I choose the Balanced Package — please generate the detailed day-by-day itinerary."
            )
          : t(
              "Tôi chọn Gói Trải nghiệm, hãy lập lịch trình chi tiết giúp tôi.",
              "I choose the Experience Package — please generate the detailed day-by-day itinerary."
            ));

      setMessages((prev) => [
        ...prev,
        {
          role: "user",
          content: optimisticText,
          packages: [],
          filtered_out: [],
          agent_trace: [],
        },
      ]);

      try {
        const res = await aiApi.chat({
          message: trimmed,
          tripId: overrideTripId !== undefined ? overrideTripId : tripId,
          threadId: overrideThreadId !== undefined ? overrideThreadId : threadId,
          selectedPackageTier: selectedTier ?? null,
          useTravelProfile: Boolean(user && useTravelProfile),
          language: lang,
        });

        applyAIResponse(res.ai, res.tripId);
        if (res.tripId && searchParams.get("tripId") !== res.tripId) {
          setSearchParams({ tripId: res.tripId }, { replace: true });
        }
        if (selectedTier) {
          setShowPackagesWhileReady(false);
        }
      } catch (err) {
        setErrorMsg(
          extractErrorMessage(
            err,
            "Không thể kết nối tới trợ lý lập lịch trình. Vui lòng thử lại sau giây lát."
          )
        );
      } finally {
        setSending(false);
      }
    },
    [
      applyAIResponse,
      lang,
      searchParams,
      sending,
      setSearchParams,
      t,
      threadId,
      tripId,
      useTravelProfile,
      user,
    ]
  );

  useEffect(() => {
    const state = location.state as PlannerLocationState | null;
    const incomingPrompt = state?.initialPrompt?.trim();

    if (incomingPrompt && autoSentPromptRef.current !== incomingPrompt) {
      autoSentPromptRef.current = incomingPrompt;
      setTripId(null);
      setThreadId(null);
      setMessages([]);
      setPackages([]);
      setSelectedPackage(null);
      setItineraryMarkdown("");
      setManualItineraryMarkdown(null);
      setPreferManualItinerary(false);
      void sendMessage(incomingPrompt, null, null, null);
      return;
    }

    if (initialTripId && user) {
      setLoadingSession(true);
      tripsApi
        .getById(initialTripId)
        .then(async (trip: TripDTO) => {
          setTripId(trip.id);
          setThreadId(trip.aiThreadId);
          setStage(trip.aiGenerated.stage);
          setRequirements(trip.aiGenerated.requirements ?? EMPTY_REQUIREMENTS);
          setPackages(trip.aiGenerated.packages ?? []);
          setSelectedPackage(trip.aiGenerated.selectedPackage ?? null);
          setFilteredOut(trip.aiGenerated.filteredOut ?? []);
          setItineraryMarkdown(trip.aiGenerated.itineraryMarkdown ?? "");
          setManualItineraryMarkdown(trip.userEdits.manualItineraryMarkdown);
          setPreferManualItinerary(trip.userEdits.preferManualItinerary);

          try {
            const session = await aiApi.getSession(trip.aiThreadId);
            if (session.messages && session.messages.length > 0) {
              setMessages(session.messages);
            }
          } catch {
            // Keep persisted Trip snapshot if local AI session was reset
          }
        })
        .catch((err) => {
          setErrorMsg(extractErrorMessage(err, "Không thể tải chuyến đi đã lưu."));
        })
        .finally(() => setLoadingSession(false));
      return;
    }

    if (!user && !initialTripId && !incomingPrompt) {
      const savedGuestThread = getGuestThreadId();
      if (savedGuestThread) {
        setLoadingSession(true);
        aiApi
          .getSession(savedGuestThread)
          .then((session) => {
            if (session.found !== false) {
              applyAIResponse(session, null);
            }
          })
          .catch(() => {
            setGuestThreadId(null);
          })
          .finally(() => setLoadingSession(false));
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTripId, user?.id]);

  const handleReset = async () => {
    setErrorMsg(null);
    try {
      await aiApi.reset(threadId);
    } catch {
      // ignore
    }
    setTripId(null);
    setThreadId(null);
    setGuestThreadId(null);
    setStage("collecting_info");
    setRequirements(EMPTY_REQUIREMENTS);
    setPackages([]);
    setSelectedPackage(null);
    setFilteredOut([]);
    setItineraryMarkdown("");
    setManualItineraryMarkdown(null);
    setPreferManualItinerary(false);
    setMessages([]);
    setSearchParams({}, { replace: true });
  };

  const handleSaveManualEdits = async (manualMarkdown: string, preferManual: boolean) => {
    if (!tripId) return;
    setSavingManual(true);
    try {
      const updated = await tripsApi.updateEdits(tripId, {
        manualItineraryMarkdown: manualMarkdown,
        preferManualItinerary: preferManual,
      });
      setManualItineraryMarkdown(updated.userEdits.manualItineraryMarkdown);
      setPreferManualItinerary(updated.userEdits.preferManualItinerary);
    } catch (err) {
      setErrorMsg(extractErrorMessage(err, "Không thể lưu bản chỉnh sửa tay."));
    } finally {
      setSavingManual(false);
    }
  };

  const handleRequestAuthToSave = () => {
    if (threadId && !user) {
      setGuestThreadId(threadId);
    }
    openAuthModal(
      "login",
      "Đăng nhập hoặc đăng ký để tự động gắn chuyến đi hiện tại vào tài khoản, chỉnh sửa tay và theo dõi chi tiêu."
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || sending) return;
    const text = input;
    setInput("");
    void sendMessage(text);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (input.trim() && !sending) {
        const text = input;
        setInput("");
        void sendMessage(text);
      }
    }
  };

  const hasItinerary = Boolean(itineraryMarkdown) || stage === "itinerary_ready";

  return (
    <div className="relative min-h-[calc(100vh-72px)] overflow-x-clip">
      <AtmosphericBackdrop image="/images/fallbacks/highlands-pine.jpg" />

      <div className="relative z-10 mx-auto max-w-[1280px] px-5 py-6 sm:px-8">
        {/* Frosted-Glass Guest Notice Banner */}
        {!user && (
          <div
            style={{
              backgroundColor: "rgba(12, 29, 22, 0.50)",
              backdropFilter: "blur(16px)",
              WebkitBackdropFilter: "blur(16px)",
              border: "1px solid rgba(255, 255, 255, 0.18)",
            }}
            className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm text-white"
          >
            <div className="flex items-center gap-2.5">
              <BookmarkCheck className="h-4 w-4 shrink-0 text-terracotta-100" />
              <span className="text-[#EFECE6]">
                Bạn đang dùng thử ở <strong className="text-white">chế độ Khách</strong>. Đăng nhập để lưu lịch trình, mở Checklist và theo dõi chi tiêu.
              </span>
            </div>
            <button
              type="button"
              onClick={handleRequestAuthToSave}
              className="inline-flex min-h-[36px] items-center rounded-full bg-cream-50 px-4 py-1.5 text-xs font-semibold text-forest-950 transition hover:bg-white"
            >
              Đăng nhập &amp; Lưu chuyến đi
            </button>
          </div>
        )}

        {/* Split Workspace */}
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
          {/* LEFT COLUMN: Warm Ivory-Beige Editorial Chat Studio */}
          <aside
            style={{ backgroundColor: "#F7F3EC" }}
            className="flex w-full shrink-0 flex-col rounded-[22px] border border-cream-200 shadow-editorial-lg lg:sticky lg:top-24 lg:h-[calc(100vh-8rem)] lg:w-[360px] xl:w-[380px]"
          >
            {/* Chat Header */}
            <div className="flex items-center justify-between gap-2 border-b border-cream-200 px-5 py-4">
              <div>
                <h1 className="font-display text-lg font-bold text-forest-950">
                  {t("Trợ lý du lịch AI", "AI Travel Assistant")}
                </h1>
                <p className="text-xs text-ink-600">
                  {t(
                    "Tư vấn điểm đến, ngân sách & lịch trình Việt Nam",
                    "Vietnam destinations, budgets & day-by-day plans"
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={handleReset}
                title={t("Bắt đầu cuộc trò chuyện mới", "Start a new conversation")}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-cream-300 bg-white px-3 py-1 text-xs font-semibold text-ink-600 transition hover:border-forest-900 hover:text-forest-950"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {t("Làm mới", "Reset")}
              </button>
            </div>

            {/* Travel Profile Auto-fill Toggle */}
            {user && (
              <div className="border-b border-cream-200 bg-cream-100 px-5 py-2.5">
                <label className="flex cursor-pointer items-center justify-between gap-2 text-xs">
                  <span className="flex items-center gap-1.5 font-semibold text-forest-900">
                    <UserCheck className="h-4 w-4 text-forest-700" />
                    {t("Tự điền từ Hồ sơ cá nhân", "Auto-fill from Travel Profile")}
                  </span>
                  <input
                    type="checkbox"
                    checked={useTravelProfile}
                    onChange={(e) => setUseTravelProfile(e.target.checked)}
                    className="h-4 w-4 rounded border-cream-300 text-forest-900 focus:ring-forest-900"
                  />
                </label>
                {useTravelProfile && (
                  <p className="mt-1 text-[11px] text-ink-600">
                    {t("Từ", "From")} <strong>{user.travelProfile.defaultOrigin}</strong> •{" "}
                    {user.travelProfile.defaultTravelers} {t("người", "people")} •{" "}
                    {t("Ngân sách", "Budget")}{" "}
                    <strong>{formatVNDShort(user.travelProfile.typicalBudgetVnd)}</strong>
                  </p>
                )}
              </div>
            )}

            {/* Messages Stream */}
            <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
              {loadingSession ? (
                <div className="space-y-3">
                  <div className="h-14 animate-pulse rounded-2xl bg-cream-200" />
                  <div className="h-24 animate-pulse rounded-2xl bg-cream-200" />
                </div>
              ) : messages.length === 0 ? (
                <div className="space-y-3">
                  <div className="rounded-2xl border border-cream-200 bg-white p-4 text-sm leading-relaxed text-ink-900">
                    <p className="font-semibold text-forest-950">
                      {t("Chào bạn", "Hi")}
                      {user ? ` ${user.fullName}` : ""}!
                    </p>
                    <p className="mt-1 text-ink-600">
                      {isEn ? (
                        <>
                          Share your departure city, trip length, budget, and travel style — even if you <strong>haven&apos;t picked a destination yet</strong>. I&apos;ll filter live weather and craft 3 tailored packages.
                        </>
                      ) : (
                        <>
                          Hãy chia sẻ điểm xuất phát, số ngày, ngân sách và sở thích của bạn — kể cả khi bạn <strong>chưa chọn được nơi đi</strong>. Mình sẽ lọc thời tiết và gợi ý 3 gói phù hợp nhất.
                        </>
                      )}
                    </p>
                  </div>

                  <div>
                    <p className="px-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-400">
                      {t("Thử nhanh một yêu cầu", "Try a quick prompt")}
                    </p>
                    <div className="mt-2 space-y-2">
                      {starterPrompts.slice(0, 3).map((prompt) => (
                        <button
                          key={prompt}
                          type="button"
                          onClick={() => void sendMessage(prompt)}
                          className="w-full rounded-xl border border-cream-200 bg-white px-3.5 py-2.5 text-left text-xs leading-relaxed text-ink-900 transition hover:border-forest-900"
                        >
                          {prompt}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                messages.map((msg, index) => (
                  <div
                    key={`${msg.role}-${index}`}
                    className={`flex flex-col ${
                      msg.role === "user" ? "items-end" : "items-start"
                    }`}
                  >
                    {msg.role === "user" ? (
                      <div className="max-w-[92%] whitespace-pre-wrap rounded-2xl rounded-br-sm bg-forest-900 px-3.5 py-2.5 text-sm leading-relaxed text-cream-50">
                        {msg.content}
                      </div>
                    ) : (
                      <div
                        className="max-w-[92%] rounded-2xl rounded-bl-sm border border-cream-200 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-ink-900 [&_li]:my-0.5 [&_ol]:my-1.5 [&_ol]:list-decimal [&_ol]:pl-4 [&_p]:mb-2 [&_p:last-child]:mb-0 [&_strong]:font-semibold [&_strong]:text-forest-950 [&_table]:my-2 [&_table]:w-full [&_table]:text-xs [&_td]:border [&_td]:border-cream-200 [&_td]:px-2 [&_td]:py-1 [&_th]:border [&_th]:border-cream-200 [&_th]:bg-cream-100 [&_th]:px-2 [&_th]:py-1 [&_th]:text-left [&_ul]:my-1.5 [&_ul]:list-disc [&_ul]:pl-4"
                        dangerouslySetInnerHTML={{
                          __html: renderMarkdownHtml(
                            (() => {
                              const raw = msg.content || "";
                              const looksLikeFullItinerary =
                                raw.length > 550 &&
                                (raw.includes("## 1.") ||
                                  raw.includes("## 3.") ||
                                  raw.includes("| Hạng mục |") ||
                                  raw.includes("# 🗺️") ||
                                  raw.includes("## 4."));
                              if (!looksLikeFullItinerary) return raw;
                              const intro = raw
                                .split("\n---")[0]
                                ?.split("\n# ")[0]
                                ?.trim();
                              const shortIntro =
                                intro && !intro.startsWith("#") && intro.length <= 500
                                  ? `${intro}\n\n`
                                  : "";
                              return `${shortIntro}${t(
                                "Lịch trình chi tiết và bảng chi phí đã được cập nhật đầy đủ ở khung bên phải →",
                                "The full updated itinerary and cost breakdown are ready on the right →"
                              )}`;
                            })()
                          ),
                        }}
                      />
                    )}
                  </div>
                ))
              )}

              {/* Natural Vietnamese Progress Indicator */}
              {sending && (
                <div
                  data-testid="ai-loading-indicator"
                  className="rounded-2xl border border-cream-300 bg-forest-100 p-3.5"
                >
                  <div className="flex items-center gap-2 text-xs font-semibold text-forest-950">
                    <Loader2 className="h-4 w-4 animate-spin text-terracotta-600" />
                    <span>
                      {t("Đang xây dựng gợi ý phù hợp...", "Crafting tailored recommendations...")}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-forest-800">
                    {progressSteps[progressIdx]}
                  </p>
                </div>
              )}

              {errorMsg && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                  {errorMsg}
                </div>
              )}

              <div ref={chatEndRef} />
            </div>

            {/* Input Bar */}
            <form
              onSubmit={handleSubmit}
              className="border-t border-cream-200 p-3"
            >
              <div className="flex items-end gap-2 rounded-2xl border border-cream-300 bg-white p-2 focus-within:border-forest-900">
                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  rows={2}
                  placeholder={t(
                    "Nhập nhu cầu hoặc yêu cầu chỉnh sửa lịch trình...",
                    "Describe your trip or ask to adjust the itinerary..."
                  )}
                  className="max-h-32 flex-1 resize-none bg-transparent px-2 py-1 text-sm text-ink-900 placeholder:text-ink-400 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sending || !input.trim()}
                  aria-label={t("Gửi tin nhắn", "Send message")}
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-forest-900 text-cream-50 transition hover:bg-forest-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <ArrowUp className="h-5 w-5" />
                </button>
              </div>
            </form>
          </aside>

          {/* RIGHT COLUMN: Visual Workspace over Misty Backdrop */}
          <main className="min-w-0 flex-1 space-y-5 pb-12">
            {/* Sticky Frosted-Glass Extracted Requirements Strip */}
            <div
              style={{
                backgroundColor: "rgba(12, 29, 22, 0.72)",
                backdropFilter: "blur(18px)",
                WebkitBackdropFilter: "blur(18px)",
                border: "1px solid rgba(255, 255, 255, 0.20)",
              }}
              className="sticky top-[76px] z-20 rounded-2xl px-4 py-3.5 text-white shadow-editorial-lg"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#DFD9CE]">
                  {t("Thông tin chuyến đi hiện tại", "Current trip details")}
                </span>
                <div className="flex items-center gap-3">
                  <span className="text-xs font-semibold text-white">
                    {stage === "collecting_info"
                      ? t("Bước 1 / 3 • Thu thập nhu cầu", "Step 1 / 3 • Gathering details")
                      : stage === "awaiting_package_choice"
                      ? t("Bước 2 / 3 • Chọn 1 trong 3 gói", "Step 2 / 3 • Choose 1 of 3 packages")
                      : t("Bước 3 / 3 • Lịch trình sẵn sàng", "Step 3 / 3 • Itinerary ready")}
                  </span>
                  <button
                    type="button"
                    disabled={sending}
                    onClick={() => (editingStrip ? setEditingStrip(false) : openStripEditor())}
                    className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-white/20 disabled:opacity-50"
                  >
                    {editingStrip ? (
                      <>
                        <X className="h-3 w-3" />
                        {t("Đóng", "Close")}
                      </>
                    ) : (
                      <>
                        <Pencil className="h-3 w-3" />
                        {t("Sửa", "Edit")}
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-[#EFECE6]">
                <button
                  type="button"
                  disabled={sending}
                  onClick={openStripEditor}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 transition hover:bg-white/20"
                  title={t("Bấm để đổi điểm xuất phát", "Click to change departure")}
                >
                  <MapPin className="h-3.5 w-3.5 text-white/80" />
                  <span>{t("Xuất phát:", "From:")}</span>
                  <strong className="text-white">
                    {requirements.origin ?? t("Chưa rõ", "Not set")}
                  </strong>
                </button>
                {requirements.preferred_destination &&
                  requirements.preferred_destination.trim().toLowerCase() !==
                    (requirements.origin ?? "").trim().toLowerCase() && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-terracotta-500/25 px-3 py-1 font-semibold text-white">
                      <Compass className="h-3.5 w-3.5 text-terracotta-100" />
                      {t("Điểm đến:", "To:")} {requirements.preferred_destination}
                    </span>
                  )}
                <button
                  type="button"
                  disabled={sending}
                  onClick={openStripEditor}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 transition hover:bg-white/20"
                  title={t("Bấm để đổi số ngày", "Click to change duration")}
                >
                  <CalendarDays className="h-3.5 w-3.5 text-white/80" />
                  <strong className="text-white">
                    {requirements.duration_days
                      ? isEn
                        ? `${requirements.duration_days} days ${Math.max(1, requirements.duration_days - 1)} nights`
                        : `${requirements.duration_days} ngày ${Math.max(1, requirements.duration_days - 1)} đêm`
                      : t("Chưa rõ số ngày", "Duration")}
                  </strong>
                </button>
                <button
                  type="button"
                  disabled={sending}
                  onClick={openStripEditor}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 tabular-nums transition hover:bg-white/20"
                  title={t("Bấm để đổi ngân sách", "Click to change budget")}
                >
                  <Wallet className="h-3.5 w-3.5 text-white/80" />
                  <strong className="text-white">
                    {requirements.budget_vnd
                      ? formatVNDShort(requirements.budget_vnd)
                      : t("Chưa rõ ngân sách", "Budget")}
                  </strong>
                </button>
                <button
                  type="button"
                  disabled={sending}
                  onClick={openStripEditor}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 transition hover:bg-white/20"
                  title={t("Bấm để đổi số người", "Click to change travelers")}
                >
                  <Users className="h-3.5 w-3.5 text-white/80" />
                  <strong className="text-white">
                    {requirements.travelers ?? 2} {t("người", "pax")}
                  </strong>
                </button>
              </div>

              {editingStrip && (
                <form
                  onSubmit={handleApplyStrip}
                  className="mt-3.5 grid grid-cols-1 gap-2.5 border-t border-white/15 pt-3.5 sm:grid-cols-2 lg:grid-cols-5"
                >
                  <div>
                    <label className="block text-[11px] text-[#DFD9CE]">
                      {t("Điểm xuất phát", "Departure city")}
                    </label>
                    <input
                      type="text"
                      value={draftOrigin}
                      onChange={(e) => setDraftOrigin(e.target.value)}
                      placeholder="TP.HCM, Hà Nội..."
                      className="mt-1 w-full rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs text-white placeholder:text-white/50 focus:border-white/50 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#DFD9CE]">
                      {t("Số ngày", "Days")}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={14}
                      value={draftDays}
                      onChange={(e) => setDraftDays(Number(e.target.value) || 2)}
                      className="mt-1 w-full rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs text-white focus:border-white/50 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#DFD9CE]">
                      {t("Ngân sách (triệu)", "Budget (M VND)")}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={200}
                      step={0.5}
                      value={draftBudgetM}
                      onChange={(e) => setDraftBudgetM(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs text-white focus:border-white/50 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#DFD9CE]">
                      {t("Số người", "Travelers")}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={draftTravelers}
                      onChange={(e) => setDraftTravelers(Number(e.target.value) || 2)}
                      className="mt-1 w-full rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs text-white focus:border-white/50 focus:outline-none"
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      type="submit"
                      disabled={sending}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-cream-50 px-3 py-2 text-xs font-semibold text-forest-950 transition hover:bg-white disabled:opacity-50"
                    >
                      <Check className="h-3.5 w-3.5" />
                      {t("Cập nhật", "Apply")}
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* Filtered-out weather warning */}
            {filteredOut.length > 0 && (
              <div
                style={{
                  backgroundColor: "rgba(180, 83, 9, 0.28)",
                  backdropFilter: "blur(12px)",
                  WebkitBackdropFilter: "blur(12px)",
                  border: "1px solid rgba(254, 243, 199, 0.30)",
                }}
                className="flex items-start gap-2.5 rounded-2xl px-4 py-3 text-xs text-[#FEF3C7]"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-terracotta-100" />
                <div>
                  <strong className="font-semibold text-white">
                    Đã tự động loại trừ điểm chưa thuận lợi:
                  </strong>{" "}
                  {filteredOut.map((f) => `${f.name} (${f.reason})`).join(" • ")}
                </div>
              </div>
            )}

            {/* Main Right-hand Canvas */}
            {sending && packages.length === 0 && !hasItinerary ? (
              <div className="space-y-4">
                <div
                  style={{ backgroundColor: "rgba(255, 255, 255, 0.14)" }}
                  className="h-7 w-64 animate-pulse rounded-lg"
                />
                <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
                  {[1, 2, 3].map((n) => (
                    <div
                      key={n}
                      style={{ backgroundColor: "rgba(247, 243, 236, 0.82)" }}
                      className="h-[380px] animate-pulse rounded-[22px] p-5"
                    >
                      <div className="h-5 w-28 rounded-full bg-cream-200" />
                      <div className="mt-4 h-7 w-36 rounded-lg bg-cream-200" />
                      <div className="mt-5 h-16 rounded-xl bg-cream-200" />
                    </div>
                  ))}
                </div>
              </div>
            ) : hasItinerary ? (
              <div className="space-y-5">
                <ItineraryWorkspace
                  tripId={tripId}
                  selectedPackage={selectedPackage}
                  destinationMedia={
                    selectedPackage
                      ? resolveDestinationMedia(
                          selectedPackage.destination_id,
                          selectedPackage.destination_name
                        )
                      : null
                  }
                  aiItineraryMarkdown={itineraryMarkdown}
                  manualItineraryMarkdown={manualItineraryMarkdown}
                  preferManualItinerary={preferManualItinerary}
                  isAuthenticated={Boolean(user)}
                  savingManual={savingManual}
                  onSaveManualEdits={handleSaveManualEdits}
                  onQuickRefine={(prompt) => void sendMessage(prompt)}
                  onRequestAuthToSave={handleRequestAuthToSave}
                />

                {packages.length > 0 && (
                  <div
                    style={{
                      backgroundColor: "rgba(12, 29, 22, 0.44)",
                      backdropFilter: "blur(14px)",
                      WebkitBackdropFilter: "blur(14px)",
                      border: "1px solid rgba(255, 255, 255, 0.16)",
                    }}
                    className="rounded-2xl p-4"
                  >
                    <button
                      type="button"
                      onClick={() => setShowPackagesWhileReady((v) => !v)}
                      className="flex w-full items-center justify-between text-left text-sm font-semibold text-white"
                    >
                      <span>Xem lại bảng so sánh 3 gói để đổi phương án khác</span>
                      {showPackagesWhileReady ? (
                        <ChevronUp className="h-4 w-4 text-white/80" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-white/80" />
                      )}
                    </button>
                    {showPackagesWhileReady && (
                      <div className="mt-4">
                        <PackageCompareGrid
                          packages={packages}
                          selectedTier={selectedPackage?.tier}
                          disabled={sending}
                          resolveMedia={resolveDestinationMedia}
                          onSelectPackage={(tier) => void sendMessage("", tier)}
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : packages.length > 0 ? (
              <PackageCompareGrid
                packages={packages}
                selectedTier={selectedPackage?.tier}
                disabled={sending}
                resolveMedia={resolveDestinationMedia}
                onSelectPackage={(tier) => void sendMessage("", tier)}
              />
            ) : (
              <div className="py-4">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#E7E2D8]">
                  {t("Bắt đầu hành trình mới", "Start a new journey")}
                </p>
                <h2
                  className="mt-2 font-display text-3xl font-bold text-white sm:text-4xl"
                  style={{ textShadow: "0 4px 20px rgba(10, 24, 18, 0.35)" }}
                >
                  {t(
                    "Mô tả chuyến đi mong muốn để xem 3 gói gợi ý",
                    "Describe your ideal trip to compare 3 tailored packages"
                  )}
                </h2>
                <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-[#EFECE6]">
                  {t(
                    "Nhắn yêu cầu của bạn ở khung bên trái hoặc chọn nhanh một gợi ý bên dưới. Bảng so sánh chi phí, thời tiết và lịch trình sẽ hiện ngay tại đây.",
                    "Chat on the left or pick a starter prompt below. Package comparisons, live weather, and day-by-day plans will appear right here."
                  )}
                </p>

                <div className="mt-6 space-y-2.5">
                  {starterPrompts.map((prompt, idx) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendMessage(prompt)}
                      style={{
                        backgroundColor: "rgba(12, 29, 22, 0.44)",
                        backdropFilter: "blur(16px)",
                        WebkitBackdropFilter: "blur(16px)",
                        border: "1px solid rgba(255, 255, 255, 0.16)",
                      }}
                      className="flex w-full items-start gap-3.5 rounded-2xl px-4 py-3.5 text-left text-white transition hover:border-white/50 hover:bg-black/35"
                    >
                      <span className="font-display text-sm font-bold text-terracotta-100">
                        0{idx + 1}
                      </span>
                      <span className="text-sm leading-relaxed text-[#F5F2EC]">
                        {prompt}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
};
