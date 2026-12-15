import { marked } from "marked";

marked.setOptions({
  breaks: true,
  gfm: true,
});

export function formatVND(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) {
    return "Chưa xác định";
  }
  return `${Math.round(amount).toLocaleString("vi-VN")}đ`;
}

export function formatVNDShort(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) {
    return "—";
  }
  if (amount >= 1_000_000) {
    const tr = amount / 1_000_000;
    return `${tr.toFixed(1).replace(/\.0$/, "").replace(".", ",")} triệu`;
  }
  if (amount >= 1_000) {
    return `${Math.round(amount / 1_000)}k`;
  }
  return `${amount}đ`;
}

export function formatDateVi(iso: string | null | undefined): string {
  if (!iso) return "Chưa chọn ngày";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Chưa chọn ngày";
  return d.toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export function renderMarkdownHtml(markdown: string): string {
  if (!markdown) return "";
  const html = marked.parse(markdown);
  return typeof html === "string" ? html : "";
}

export function extractErrorMessage(err: unknown, fallback = "Đã có lỗi xảy ra, vui lòng thử lại."): string {
  if (typeof err === "object" && err !== null) {
    const maybeAxios = err as {
      response?: { data?: { error?: { message?: string } } };
      message?: string;
    };
    if (maybeAxios.response?.data?.error?.message) {
      return maybeAxios.response.data.error.message;
    }
    if (maybeAxios.message) {
      if (maybeAxios.message === "Network Error") {
        return "Không thể kết nối tới Backend Server (cổng 5000). Vui lòng kiểm tra cửa sổ TripMate Backend API đã chạy chưa.";
      }
      return maybeAxios.message;
    }
  }
  return fallback;
}

export function exportItineraryToPrint(title: string, markdown: string): void {
  const htmlBody = renderMarkdownHtml(markdown);
  const win = window.open("", "_blank", "width=900,height=720");
  if (!win) {
    window.print();
    return;
  }
  win.document.write(`<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <title>${title}</title>
  <style>
    body { font-family: "Be Vietnam Pro", system-ui, sans-serif; color: #1c1917; max-width: 820px; margin: 32px auto; padding: 0 24px; line-height: 1.65; }
    h1 { color: #1b4332; border-bottom: 2px solid #e6dfd3; padding-bottom: 10px; }
    h2 { color: #1b4332; background: #f3efe8; border-left: 4px solid #1b4332; padding: 8px 12px; margin-top: 24px; }
    h3 { color: #b45309; margin-top: 16px; }
    table { width: 100%; border-collapse: collapse; margin: 14px 0; font-size: 13px; }
    th, td { border: 1px solid #d5cbb9; padding: 8px; text-align: left; }
    th { background: #e8f0ec; color: #112b20; }
    code { background: #f3efe8; padding: 2px 5px; border-radius: 4px; }
  </style>
</head>
<body>${htmlBody}</body>
</html>`);
  win.document.close();
  setTimeout(() => {
    win.focus();
    win.print();
  }, 350);
}

export function getRegionFallbackImage(
  region?: string | null,
  destination?: string | null
): string {
  const r = (region ?? "").toLowerCase();
  const d = (destination ?? "").toLowerCase();

  if (
    r.includes("tây nguyên") ||
    d.includes("đà lạt") ||
    d.includes("bảo lộc") ||
    d.includes("măng đen") ||
    d.includes("buôn ma thuột")
  ) {
    return "/images/fallbacks/highlands-pine.jpg";
  }
  if (
    r.includes("tây bắc") ||
    r.includes("đông bắc") ||
    d.includes("sa pa") ||
    d.includes("sapa") ||
    d.includes("hà giang") ||
    d.includes("mộc châu") ||
    d.includes("tà xùa")
  ) {
    return "/images/fallbacks/mountain-north.jpg";
  }
  if (
    r.includes("cửu long") ||
    d.includes("bến tre") ||
    d.includes("cần thơ") ||
    d.includes("đồng tháp") ||
    d.includes("an giang") ||
    d.includes("cà mau")
  ) {
    return "/images/fallbacks/mekong-river.jpg";
  }
  if (
    d.includes("phú quốc") ||
    d.includes("nha trang") ||
    d.includes("vũng tàu") ||
    d.includes("mũi né") ||
    d.includes("phan thiết") ||
    d.includes("quy nhơn") ||
    d.includes("côn đảo") ||
    d.includes("phú quý") ||
    d.includes("lý sơn") ||
    d.includes("hạ long") ||
    d.includes("cát bà") ||
    d.includes("vĩnh hy") ||
    d.includes("nam du")
  ) {
    return "/images/fallbacks/beach-island.jpg";
  }
  if (d.includes("hồ chí minh") || d.includes("sài gòn") || d.includes("đà nẵng")) {
    return "/images/fallbacks/modern-city.jpg";
  }
  return "/images/fallbacks/heritage-town.jpg";
}
