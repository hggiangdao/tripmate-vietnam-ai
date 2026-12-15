import React from "react";
import { Link } from "react-router-dom";
import { Compass } from "lucide-react";

export const Footer: React.FC = () => {
  return (
    <footer
      style={{
        backgroundColor: "rgba(10, 24, 18, 0.72)",
        backdropFilter: "blur(16px)",
        WebkitBackdropFilter: "blur(16px)",
        borderTop: "1px solid rgba(255, 255, 255, 0.12)",
      }}
      className="relative z-10 mt-auto text-white"
    >
      <div className="mx-auto max-w-[1280px] px-5 py-10 sm:px-8">
        <div
          style={{ borderBottom: "1px solid rgba(255, 255, 255, 0.12)" }}
          className="grid grid-cols-1 gap-8 pb-8 md:grid-cols-12"
        >
          <div className="space-y-3 md:col-span-5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white">
                <Compass className="h-5 w-5" />
              </span>
              <span className="font-display text-lg font-bold text-white">
                TripMate Việt Nam
              </span>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-[#DFD9CE]">
              Trợ lý gợi ý điểm đến và lập lịch trình du lịch khắp 65 địa danh Việt Nam — cân đối ngân sách minh bạch và dễ dàng tùy biến theo nhịp đi riêng của bạn.
            </p>
          </div>

          <div className="space-y-2.5 md:col-span-3">
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-white/75">
              Khám phá
            </h3>
            <ul className="space-y-2 text-sm text-[#DFD9CE]">
              <li>
                <Link to="/explore" className="transition hover:text-white">
                  Tất cả 65 điểm đến
                </Link>
              </li>
              <li>
                <Link
                  to="/explore?macroRegion=Mi%E1%BB%81n%20B%E1%BA%AFc"
                  className="transition hover:text-white"
                >
                  Du lịch Miền Bắc
                </Link>
              </li>
              <li>
                <Link
                  to="/explore?macroRegion=Mi%E1%BB%81n%20Trung"
                  className="transition hover:text-white"
                >
                  Du lịch Miền Trung
                </Link>
              </li>
              <li>
                <Link
                  to="/explore?macroRegion=T%C3%A2y%20Nguy%C3%AAn"
                  className="transition hover:text-white"
                >
                  Khám phá Tây Nguyên
                </Link>
              </li>
              <li>
                <Link
                  to="/explore?macroRegion=Mi%E1%BB%81n%20Nam"
                  className="transition hover:text-white"
                >
                  Miền Nam &amp; Đảo Tây Nam
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5 md:col-span-4">
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-white/75">
              Lập kế hoạch
            </h3>
            <ul className="space-y-2 text-sm text-[#DFD9CE]">
              <li>
                <Link to="/planner" className="transition hover:text-white">
                  Lập lịch trình cùng AI
                </Link>
              </li>
              <li>
                <Link to="/trips" className="transition hover:text-white">
                  Chuyến đi của tôi
                </Link>
              </li>
              <li>
                <Link to="/profile" className="transition hover:text-white">
                  Hồ sơ du lịch cá nhân
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="flex flex-col items-start justify-between gap-2 pt-6 text-xs text-white/60 sm:flex-row sm:items-center">
          <p>© 2026 TripMate Việt Nam. Đồng hành cùng những chuyến đi khắp dải đất hình chữ S.</p>
          <p>Dữ liệu thời tiết, tuyến đường và chi phí được cập nhật theo thời gian thực.</p>
        </div>
      </div>
    </footer>
  );
};
