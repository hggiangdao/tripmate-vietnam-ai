import fs from "node:fs";
import path from "node:path";
import axios from "axios";
import { CLIENT_PUBLIC_DIR, PROJECT_ROOT } from "../src/config/env.js";
import { DESTINATION_FILE_PREFIXES } from "../src/data/destinationImages.js";
import { loadDestinationCatalog } from "../src/services/destinationCatalog.service.js";

async function checkImageSource(
  url: string
): Promise<{ ok: boolean; status: number | string; contentType: string }> {
  // Kiểm tra file ảnh cục bộ trong `client/public/`
  if (url.startsWith("/")) {
    const cleanRel = decodeURIComponent(url).replace(/^\/+/, "");
    const absPath = path.join(CLIENT_PUBLIC_DIR, cleanRel);
    if (!fs.existsSync(absPath)) {
      return { ok: false, status: "FILE_NOT_FOUND", contentType: "" };
    }
    const stat = fs.statSync(absPath);
    if (!stat.isFile() || stat.size === 0) {
      return { ok: false, status: "EMPTY_FILE", contentType: "" };
    }
    return { ok: true, status: `LOCAL_OK (${Math.round(stat.size / 1024)}KB)`, contentType: "image/local" };
  }

  try {
    const res = await axios.head(url, {
      timeout: 12000,
      maxRedirects: 5,
      validateStatus: () => true,
      headers: { "User-Agent": "TripMateVietnamImageVerifier/1.0" },
    });
    const ct = String(res.headers["content-type"] ?? "");
    if (res.status >= 200 && res.status < 300 && ct.startsWith("image/")) {
      return { ok: true, status: res.status, contentType: ct };
    }
    const getRes = await axios.get(url, {
      timeout: 12000,
      maxRedirects: 5,
      responseType: "arraybuffer",
      validateStatus: () => true,
      headers: {
        "User-Agent": "TripMateVietnamImageVerifier/1.0",
        Range: "bytes=0-1024",
      },
    });
    const getCt = String(getRes.headers["content-type"] ?? "");
    return {
      ok: getRes.status >= 200 && getRes.status < 300 && getCt.startsWith("image/"),
      status: getRes.status,
      contentType: getCt,
    };
  } catch (err) {
    return {
      ok: false,
      status: err instanceof Error ? err.message : "NETWORK_ERROR",
      contentType: "",
    };
  }
}

async function main() {
  const catalog = loadDestinationCatalog();
  const customCount = catalog.filter((d) => d.hasCustomImages).length;
  const multiPhotoCount = catalog.filter((d) => d.images.length > 1).length;
  const allUrls = [...new Set(catalog.flatMap((d) => d.images))];

  console.log(
    `[verify-images] Kiểm tra ${catalog.length} điểm đến (${customCount}/65 đã có ảnh riêng trong anhdiadiem, ${multiPhotoCount} điểm có >=2 ảnh, tổng ${allUrls.length} file ảnh)...`
  );

  const urlResults = new Map<string, { ok: boolean; status: number | string; contentType: string }>();
  for (let i = 0; i < allUrls.length; i += 10) {
    const batch = allUrls.slice(i, i + 10);
    const results = await Promise.all(
      batch.map(async (u) => [u, await checkImageSource(u)] as const)
    );
    for (const [u, r] of results) {
      urlResults.set(u, r);
    }
  }

  const failed: Array<{ id: string; name: string; url: string; status: number | string }> = [];
  for (const d of catalog) {
    for (const imgUrl of d.images) {
      const res = urlResults.get(imgUrl);
      if (!res?.ok) {
        failed.push({ id: d.id, name: d.name, url: imgUrl, status: res?.status ?? "UNKNOWN" });
      }
    }
  }

  console.log(
    `[verify-images] Kết quả: ${allUrls.length - failed.length}/${allUrls.length} file ảnh hợp lệ!`
  );

  const missingCustom = catalog.filter((d) => !d.hasCustomImages);
  if (missingCustom.length > 0) {
    console.log(
      `[verify-images] Điểm đến chưa có ảnh riêng trong anhdiadiem (${missingCustom.length}): ${missingCustom
        .map((d) => `${d.id} (${d.name})`)
        .join(", ")}`
    );
  }

  if (failed.length > 0) {
    console.error("[verify-images] Các file ảnh bị lỗi:");
    for (const f of failed) {
      console.error(`  - ${f.id} (${f.name}): [${f.status}] ${f.url}`);
    }
    process.exit(1);
  }

  // Tự động cập nhật file CHECKLIST_ANH_65_DIA_DIEM.md ở thư mục gốc
  const lines: string[] = [
    "# Checklist Ảnh 65 Địa Điểm Việt Nam (`anhdiadiem`)",
    "",
    "- **Thư mục lưu ảnh:** `client/public/images/anhdiadiem/`",
    `- **Tiến độ:** **${customCount} / ${catalog.length}** địa điểm đã có ảnh riêng (**${multiPhotoCount}** địa điểm có từ **2 ảnh trở lên** hỗ trợ trượt \`<\` \`>\`).`,
    "- **Quy ước đặt tên:** `<prefix>.jpg`, `<prefix>2.jpg`, `<prefix>3.jpg`... (hỗ trợ `.jpg`, `.jpeg`, `.png`, `.webp`). Backend tự quét theo `mtimeMs` nên chỉ cần F5 trình duyệt sau khi thêm file.",
    "",
  ];

  if (missingCustom.length > 0) {
    lines.push(`## Còn thiếu ảnh riêng (${missingCustom.length} địa điểm)`, "");
    for (const d of missingCustom) {
      const prefix = DESTINATION_FILE_PREFIXES[d.id]?.[0] ?? d.id;
      lines.push(
        `- [ ] **${d.name}** (*${d.province}*) — File đề xuất: \`${prefix}.jpg\` (có thể thêm \`${prefix}2.jpg\`, \`${prefix}3.jpg\`)`
      );
    }
    lines.push("");
  }

  const macroGroups = ["Miền Bắc", "Miền Trung", "Tây Nguyên", "Miền Nam"] as const;
  for (const group of macroGroups) {
    const list = catalog.filter((d) => d.macroRegion === group);
    const doneInGroup = list.filter((d) => d.hasCustomImages).length;
    lines.push(`## ${group} (${doneInGroup}/${list.length})`, "");
    for (const d of list) {
      const mark = d.hasCustomImages ? "x" : " ";
      const currentFiles = d.hasCustomImages
        ? d.images.map((u) => decodeURIComponent(u.split("/").pop() ?? "")).join(", ")
        : "Chưa có (dùng ảnh dự phòng vùng miền)";
      const firstFileName = d.hasCustomImages
        ? decodeURIComponent(d.images[0]!.split("/").pop() ?? "")
        : "";
      const basePrefix = firstFileName
        ? firstFileName.replace(/\d*\.[a-zA-Z]+$/, "")
        : DESTINATION_FILE_PREFIXES[d.id]?.[0] ?? d.id;
      const nextSuffix = d.hasCustomImages ? String(d.images.length + 1) : "";
      lines.push(
        `- [${mark}] **${d.name}** (*${d.province}*) — Hiện có: \`${currentFiles}\` · Ảnh kế tiếp: \`${basePrefix}${nextSuffix}.jpg\``
      );
    }
    lines.push("");
  }

  const checklistPath = path.join(PROJECT_ROOT, "CHECKLIST_ANH_65_DIA_DIEM.md");
  fs.writeFileSync(checklistPath, lines.join("\n"), "utf-8");
  console.log(`[verify-images] Đã cập nhật checklist tại: ${checklistPath}`);
  console.log("[verify-images] TẤT CẢ ẢNH ĐỀU TỒN TẠI VÀ HỢP LỆ 100%!");
}

main();
