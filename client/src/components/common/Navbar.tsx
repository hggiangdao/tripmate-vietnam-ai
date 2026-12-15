import React, { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { Compass, LogOut, Menu, User, X } from "lucide-react";
import { Globe, LogOut, Menu, User, X } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useLanguage } from "../../context/LanguageContext";

const NAV_ITEMS = [
  { to: "/explore", label: "Khám phá" },
  { to: "/planner", label: "Lập lịch trình" },
  { to: "/trips", label: "Chuyến đi của tôi" },
];

export const Navbar: React.FC = () => {
  const { user, openAuthModal, logout } = useAuth();
  const { lang, setLang, t } = useLanguage();
  const navItems = [
    { to: "/explore", label: t("Khám phá", "Explore") },
    { to: "/planner", label: t("Lập lịch trình", "AI Planner") },
    { to: "/trips", label: t("Chuyến đi của tôi", "My Trips") },
  ];
  const { pathname } = useLocation();
  const isHome = pathname === "/";
  const [mobileOpen, setMobileOpen] = useState(false);
  const [homeHoverVisible, setHomeHoverVisible] = useState(false);
  const hideTimerRef = useRef<number | null>(null);
  const navigate = useNavigate();

  const clearHideTimer = () => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  };

  const showHomeNav = () => {
    clearHideTimer();
    setHomeHoverVisible(true);
  };

  const scheduleHideHomeNav = () => {
    clearHideTimer();
    hideTimerRef.current = window.setTimeout(() => {
      setHomeHoverVisible(false);
    }, 260);
  };

  useEffect(() => {
    if (!isHome) {
      clearHideTimer();
      setHomeHoverVisible(false);
      return;
    }

    const handleMouseMove = (e: MouseEvent) => {
      if (e.clientY <= 28) {
        showHomeNav();
      }
    };

    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    return () => {
      clearHideTimer();
      window.removeEventListener("mousemove", handleMouseMove);
    };
  }, [isHome]);

  const handleLogout = async () => {
    await logout();
    setMobileOpen(false);
    navigate("/");
  };

  const isVisible = !isHome || homeHoverVisible || mobileOpen;

  // Unified dark frosted glass across Home & all misty atmospheric inner pages
  const headerGlassStyle: React.CSSProperties = {
    backgroundColor: isHome ? "rgba(12, 29, 22, 0.44)" : "rgba(12, 29, 22, 0.58)",
    backdropFilter: "blur(18px) saturate(140%)",
    WebkitBackdropFilter: "blur(18px) saturate(140%)",
    borderBottom: "1px solid rgba(255, 255, 255, 0.14)",
  };

  return (
    <>
      {/* Top hover sensor & subtle hint pill when Navbar is hidden on Home */}
      {isHome && !isVisible && (
        <>
          <div
            aria-hidden="true"
            onMouseEnter={showHomeNav}
            className="fixed inset-x-0 top-0 z-40 h-7"
          />
          <div
            aria-hidden="true"
            onMouseEnter={showHomeNav}
            className="fixed left-1/2 top-2.5 z-40 hidden -translate-x-1/2 cursor-pointer md:flex"
          >
            <span className="h-1 w-12 rounded-full bg-white/45 transition hover:bg-white/80" />
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Mở menu"
            style={{
              backgroundColor: "rgba(12, 29, 22, 0.46)",
              backdropFilter: "blur(12px)",
              WebkitBackdropFilter: "blur(12px)",
            }}
            className="fixed right-4 top-4 z-40 flex h-11 w-11 items-center justify-center rounded-xl border border-white/30 text-white md:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
        </>
      )}

      <header
        style={headerGlassStyle}
        onMouseEnter={isHome ? showHomeNav : undefined}
        onMouseLeave={isHome && !mobileOpen ? scheduleHideHomeNav : undefined}
        onFocus={isHome ? showHomeNav : undefined}
        className={
          isHome
            ? `fixed inset-x-0 top-0 z-50 transition-all duration-300 ease-out ${isVisible
              ? "translate-y-0 opacity-100"
              : "-translate-y-full opacity-0 pointer-events-none"
            }`
            : "sticky top-0 z-40"
        }
      >
        <div className="mx-auto flex h-[72px] max-w-[1280px] items-center justify-between gap-4 px-5 sm:px-8">
          {/* Editorial Wordmark */}
          <Link
            to="/"
            className="group flex items-center gap-2.5 focus-visible:outline-white"
          >
            <img
              src="/images/logo.png"
              alt="TripMate Vietnam"
              className="h-9 w-9 rounded-xl border border-white/25 object-cover shadow-sm transition-transform duration-200 group-hover:-translate-y-0.5"
            />
            <div className="leading-none">
              <span className="block font-display text-lg font-bold tracking-tight text-white">
                TripMate
              </span>
              <span className="mt-0.5 block text-[10px] font-semibold uppercase tracking-[0.18em] text-white/75">
                Việt Nam
                {t("Việt Nam", "Vietnam")}
              </span>
            </div>
          </Link>

          {/* Minimal Desktop Navigation */}
          <nav
            aria-label="Điều hướng chính"
            aria-label={t("Điều hướng chính", "Main navigation")}
            className="hidden items-center gap-7 md:flex"
          >
            {NAV_ITEMS.map((item) => (
              {
                navItems.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      `relative py-2 text-sm font-medium transition-colors ${isActive
                        ? "font-semibold text-white after:absolute after:bottom-0 after:left-0 after:right-0 after:h-[2px] after:rounded-full after:bg-white"
                        : "text-white/80 hover:text-white"
                      }`
                    }
                  >
                    {item.label}
                  </NavLink>
                ))
              }
          </nav>

          {/* Single Refined Account Button / User Profile */}
          <div className="hidden items-center gap-2 md:flex">
            {/* Language Switcher + Single Refined Account Button / User Profile */}
            <div className="hidden items-center gap-2.5 md:flex">
              <div
                role="group"
                aria-label={t("Chọn ngôn ngữ", "Choose language")}
                className="inline-flex items-center rounded-full border border-white/30 bg-white/10 p-0.5 text-[11px] font-semibold"
              >
                <button
                  type="button"
                  onClick={() => setLang("vi")}
                  className={`rounded-full px-2.5 py-1 transition ${lang === "vi"
                      ? "bg-cream-50 text-forest-950 shadow-sm"
                      : "text-white/80 hover:text-white"
                    }`}
                >
                  VI
                </button>
                <button
                  type="button"
                  onClick={() => setLang("en")}
                  className={`rounded-full px-2.5 py-1 transition ${lang === "en"
                      ? "bg-cream-50 text-forest-950 shadow-sm"
                      : "text-white/80 hover:text-white"
                    }`}
                >
                  EN
                </button>
              </div>

              {user ? (
                <>
                  <Link
                    to="/profile"
                    className="inline-flex items-center gap-2 rounded-full border border-white/35 bg-white/10 py-1.5 pl-1.5 pr-3.5 text-sm font-medium text-white transition hover:border-white/75 hover:bg-white/20"
                  >
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-cream-50 text-xs font-bold text-forest-950">
                      {user.fullName.charAt(0).toUpperCase()}
                    </span>
                    <span className="max-w-[130px] truncate">{user.fullName}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    title="Đăng xuất"
                    aria-label="Đăng xuất"
                    title={t("Đăng xuất", "Sign out")}
                    aria-label={t("Đăng xuất", "Sign out")}
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-white/30 bg-white/10 text-white/85 transition hover:border-white hover:bg-white/20 hover:text-white"
                  >
                    <LogOut className="h-4 w-4" />
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => openAuthModal("login")}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-white/75 bg-white/10 px-4 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-white hover:text-forest-950 active:scale-[0.98]"
                >
                  <User className="h-4 w-4" />
                  <span>Đăng nhập</span>
                  <span>{t("Đăng nhập", "Sign in")}</span>
                </button>
              )}
            </div>

            {/* Mobile Menu Button */}
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-expanded={mobileOpen}
              aria-label={mobileOpen ? "Đóng menu" : "Mở menu"}
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/30 bg-white/10 text-white md:hidden"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>

          {/* Mobile Drawer */}
          {mobileOpen && (
          <div
            style={{
              backgroundColor: "rgba(12, 29, 22, 0.90)",
              backdropFilter: "blur(18px)",
              WebkitBackdropFilter: "blur(18px)",
            }}
            className="space-y-1.5 border-t border-white/15 px-5 py-4 md:hidden"
          >
            {NAV_ITEMS.map((item) => (
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `block rounded-xl px-4 py-3 text-sm font-semibold transition ${isActive
                    ? "bg-white/15 text-white"
                    : "text-white/80 hover:bg-white/10 hover:text-white"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
            <div className="flex items-center justify-between border-t border-white/15 px-2 pt-3">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-white/80">
                <Globe className="h-3.5 w-3.5" />
                {t("Ngôn ngữ", "Language")}
              </span>
              <div className="inline-flex items-center rounded-full border border-white/30 bg-white/10 p-0.5 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setLang("vi")}
                  className={`rounded-full px-3 py-1 transition ${
                    lang === "vi" ? "bg-cream-50 text-forest-950" : "text-white/80"
                  }`}
                >
                  VI
                </button>
                <button
                  type="button"
                  onClick={() => setLang("en")}
                  className={`rounded-full px-3 py-1 transition ${
                    lang === "en" ? "bg-cream-50 text-forest-950" : "text-white/80"
                  }`}
                >
                  EN
                </button>
              </div>
            </div>
            <div className="border-t border-white/15 pt-3">
              {user ? (
                <div className="flex flex-col gap-2">
                  <Link
                    to="/profile"
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-3 text-sm font-semibold text-white"
                  >
                    <User className="h-4 w-4" />
                    Hồ sơ: {user.fullName}
                    {t("Hồ sơ", "Profile")}: {user.fullName}
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full rounded-xl border border-white/25 py-3 text-sm font-semibold text-white/90"
                  >
                    Đăng xuất
                    {t("Đăng xuất", "Sign out")}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    openAuthModal("login");
                  }}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-white/75 bg-white/10 py-3 text-sm font-semibold text-white transition hover:bg-white hover:text-forest-950"
                >
                  <User className="h-4 w-4" />
                  Đăng nhập / Đăng ký
                  {t("Đăng nhập / Đăng ký", "Sign in / Sign up")}
                </button>
              )}
            </div>
          </div>
        )}
      </header>
    </>
  );
};
