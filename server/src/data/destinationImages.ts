import fs from "node:fs";
import path from "node:path";
import { ANH_DIA_DIEM_DIR } from "../config/env.js";
import type { MacroRegion } from "../types/contracts.js";

/**
 * Bộ 6 ảnh dự phòng cục bộ (/client/public/images/fallbacks/)
 * Đảm bảo 100% không bao giờ 404 kể cả khi chưa thêm ảnh riêng cho địa điểm.
 */
export const REGIONAL_FALLBACK_IMAGES = {
  beachIsland: "/images/fallbacks/beach-island.jpg",
  mountainNorth: "/images/fallbacks/mountain-north.jpg",
  highlandsPine: "/images/fallbacks/highlands-pine.jpg",
  mekongRiver: "/images/fallbacks/mekong-river.jpg",
  heritageTown: "/images/fallbacks/heritage-town.jpg",
  modernCity: "/images/fallbacks/modern-city.jpg",
} as const;

export function resolveFallbackImage(region: string, tags: string[]): string {
  const tagSet = new Set(tags.map((t) => t.toLowerCase()));
  if (tagSet.has("biển") || tagSet.has("đảo") || tagSet.has("vịnh")) {
    return REGIONAL_FALLBACK_IMAGES.beachIsland;
  }
  if (region === "Tây Nguyên") {
    return REGIONAL_FALLBACK_IMAGES.highlandsPine;
  }
  if (region === "Đồng bằng sông Cửu Long" || tagSet.has("sông nước")) {
    return REGIONAL_FALLBACK_IMAGES.mekongRiver;
  }
  if (region === "Tây Bắc" || region === "Đông Bắc" || tagSet.has("săn mây")) {
    return REGIONAL_FALLBACK_IMAGES.mountainNorth;
  }
  if (tagSet.has("thành phố") || tagSet.has("hiện đại")) {
    return REGIONAL_FALLBACK_IMAGES.modernCity;
  }
  return REGIONAL_FALLBACK_IMAGES.heritageTown;
}

export function resolveMacroRegion(region: string): MacroRegion {
  if (region === "Miền Bắc" || region === "Tây Bắc" || region === "Đông Bắc") {
    return "Miền Bắc";
  }
  if (region === "Bắc Trung Bộ" || region === "Miền Trung" || region === "Nam Trung Bộ") {
    return "Miền Trung";
  }
  if (region === "Tây Nguyên") {
    return "Tây Nguyên";
  }
  return "Miền Nam";
}

/**
 * Bảng tiền tố tên file trong `client/public/images/anhdiadiem/` cho 65 địa điểm.
 * Hỗ trợ nhiều ảnh cho mỗi địa điểm (VD: `dalat.jpg`, `dalat2.jpg`, `dalat3.jpg`
 * hoặc thư mục con `anhdiadiem/dalat/...`) cũng như các cách viết tên phổ biến.
 */
export const DESTINATION_FILE_PREFIXES: Record<string, string[]> = {
  dalat: ["dalat"],
  muine: ["muine", "phanthiet", "phanthietmuine"],
  vungtau: ["vungtau"],
  phuquoc: ["phuquoc"],
  nhatrang: ["nhatrang"],
  danang: ["danang"],
  hoian: ["hoian"],
  hue: ["hue"],
  quynhon: ["quynhon"],
  phuyen: ["phuyen", "tuyhoa"],
  condao: ["condao"],
  cantho: ["cantho"],
  baoloc: ["baoloc"],
  buonmathuot: ["buonmathuot", "buonmathuat", "buonmethuot"],
  tayninh: ["tayninh"],
  chaudoc: ["chaudoc", "angiang"],
  hanoi: ["hanoi"],
  ninhbinh: ["ninhbinh"],
  halong: ["halong"],
  sapa: ["sapa"],
  hagiang: ["hagiang"],
  mocchau: ["mocchau"],
  catba: ["catba", "daocatba"],
  maichau: ["maichau", "maichaupuluong", "puluong"],
  phongnha: ["phongnha", "quangbinh"],
  lyson: ["lyson", "daolyson"],
  hcm: ["hcm", "hochiminh", "saigon", "tphcm"],
  camau: ["camau"],
  bentre: ["bentre"],
  hotram: ["hotram", "binhchau", "hotrambinhchau"],
  dongthap: ["dongthap", "sadec", "tramchim"],
  namdu: ["namdu", "quandaonamdu"],
  mangden: ["mangden"],
  phuquy: ["phuquy", "daophuquy"],
  vinhhy: ["vinhhy", "vinhhi"],
  culaocham: ["culaocham", "daoculaocham"],
  caobang: ["caobang", "thacbangioc", "bangioc"],
  taxua: ["taxua"],
  mucangchai: ["mucangchai"],
  tamdao: ["tamdao"],
  yty: ["yty"],
  bacha: ["bacha"],
  hoangsuphi: ["hoangsuphi", "hoangssuphi"],
  binhlieu: ["binhlieu"],
  coto: ["coto", "daocoto"],
  quanlan: ["quanlan", "daoquanlan", "minhchau", "quanlanminhchau"],
  babe: ["babe", "hobabe"],
  nahang: ["nahang", "lambinh", "nahanglambinh"],
  huulien: ["huulien", "donglam"],
  dienbien: ["dienbien", "dienbienapachai", "apachai"],
  binhhung: ["binhhung", "binhba", "daobinhhung", "daobinhba"],
  diepson: ["diepson", "daodiepson"],
  langco: ["langco", "vinhlangco"],
  conco: ["conco", "daoconco"],
  thiencam: ["thiencam", "bienthiencam"],
  pumat: ["pumat", "vqgpumat"],
  tanang: ["tanang", "tanangphandung"],
  tadung: ["tadung", "hotadung"],
  pleiku: ["pleiku", "gialai"],
  cattien: ["cattien", "namcattien", "vqgnamcattien"],
  cangio: ["cangio", "daothanhan", "thanhan"],
  hatien: ["hatien"],
  honson: ["honson", "daohonson"],
  tanlap: ["tanlap", "langnoitanlap"],
  travinh: ["travinh"],
};

const ALLOWED_IMAGE_EXT = new Set([".jpg", ".jpeg", ".png", ".webp", ".avif"]);

interface IndexedEntry {
  url: string;
  order: number;
  fileName: string;
}

let cachedDirMtimeMs = -1;
let cachedImagesByDestId: Map<string, string[]> = new Map();

function buildPrefixLookup(): Map<string, string> {
  const map = new Map<string, string>();
  for (const [destId, prefixes] of Object.entries(DESTINATION_FILE_PREFIXES)) {
    map.set(destId.toLowerCase(), destId);
    for (const p of prefixes) {
      map.set(p.toLowerCase(), destId);
    }
  }
  return map;
}

const PREFIX_TO_DEST_ID = buildPrefixLookup();
// Sắp xếp tiền tố dài trước ngắn sau để khớp chính xác nhất (VD: `maichaupuluong` trước `maichau`)
const SORTED_PREFIXES = [...PREFIX_TO_DEST_ID.keys()].sort((a, b) => b.length - a.length);

function matchFileToDestination(fileName: string): { destId: string; order: number } | null {
  const ext = path.extname(fileName).toLowerCase();
  if (!ALLOWED_IMAGE_EXT.has(ext)) return null;

  const base = path.basename(fileName, ext).toLowerCase().trim();
  if (!base) return null;

  for (const prefix of SORTED_PREFIXES) {
    if (base === prefix) {
      return { destId: PREFIX_TO_DEST_ID.get(prefix)!, order: 1 };
    }
    if (base.startsWith(prefix)) {
      const rest = base.slice(prefix.length);
      const numMatch = rest.match(/^[-_ ()]*(\d+)\)?$/);
      if (numMatch) {
        const n = Number(numMatch[1]);
        return {
          destId: PREFIX_TO_DEST_ID.get(prefix)!,
          order: Number.isFinite(n) && n >= 1 ? n : 99,
        };
      }
    }
  }

  return null;
}

function scanAnhDiaDiemIfNeeded(): Map<string, string[]> {
  try {
    if (!fs.existsSync(ANH_DIA_DIEM_DIR)) {
      cachedImagesByDestId = new Map();
      cachedDirMtimeMs = -1;
      return cachedImagesByDestId;
    }

    const stat = fs.statSync(ANH_DIA_DIEM_DIR);
    if (stat.mtimeMs === cachedDirMtimeMs && cachedImagesByDestId.size > 0) {
      return cachedImagesByDestId;
    }

    const grouped = new Map<string, IndexedEntry[]>();
    const entries = fs.readdirSync(ANH_DIA_DIEM_DIR, { withFileTypes: true });

    for (const entry of entries) {
      if (entry.isFile()) {
        const matched = matchFileToDestination(entry.name);
        if (matched) {
          const list = grouped.get(matched.destId) ?? [];
          list.push({
            url: `/images/anhdiadiem/${encodeURIComponent(entry.name)}`,
            order: matched.order,
            fileName: entry.name,
          });
          grouped.set(matched.destId, list);
        }
      } else if (entry.isDirectory()) {
        // Hỗ trợ cả thư mục con: `client/public/images/anhdiadiem/<destId_hoac_alias>/1.jpg`
        const folderKey = entry.name.toLowerCase().trim();
        const folderDestId = PREFIX_TO_DEST_ID.get(folderKey);
        if (folderDestId) {
          const subDir = path.join(ANH_DIA_DIEM_DIR, entry.name);
          const subFiles = fs.readdirSync(subDir, { withFileTypes: true });
          for (const sf of subFiles) {
            if (!sf.isFile()) continue;
            const ext = path.extname(sf.name).toLowerCase();
            if (!ALLOWED_IMAGE_EXT.has(ext)) continue;
            const baseNum = Number(path.basename(sf.name, ext).replace(/\D+/g, "")) || 50;
            const list = grouped.get(folderDestId) ?? [];
            list.push({
              url: `/images/anhdiadiem/${encodeURIComponent(entry.name)}/${encodeURIComponent(sf.name)}`,
              order: baseNum,
              fileName: sf.name,
            });
            grouped.set(folderDestId, list);
          }
        }
      }
    }

    const nextMap = new Map<string, string[]>();
    for (const [destId, items] of grouped.entries()) {
      items.sort((a, b) => {
        if (a.order !== b.order) return a.order - b.order;
        return a.fileName.localeCompare(b.fileName, "en", { numeric: true });
      });
      nextMap.set(
        destId,
        items.map((x) => x.url)
      );
    }

    cachedImagesByDestId = nextMap;
    cachedDirMtimeMs = stat.mtimeMs;
    return cachedImagesByDestId;
  } catch {
    return cachedImagesByDestId;
  }
}

export function getAnhDiaDiemMtimeMs(): number {
  try {
    return fs.existsSync(ANH_DIA_DIEM_DIR) ? fs.statSync(ANH_DIA_DIEM_DIR).mtimeMs : -1;
  } catch {
    return -1;
  }
}

export function getLocalDestinationImages(destId: string): string[] {
  const map = scanAnhDiaDiemIfNeeded();
  return map.get(destId) ?? [];
}

export function resolveDestinationImages(
  destId: string | null | undefined,
  region?: string | null,
  tags: string[] = []
): {
  imageUrl: string;
  images: string[];
  hasCustomImages: boolean;
  fallbackImageUrl: string;
} {
  const fallbackImageUrl = resolveFallbackImage(region ?? "", tags);
  const localImages = destId ? getLocalDestinationImages(destId) : [];

  if (localImages.length > 0) {
    return {
      imageUrl: localImages[0]!,
      images: localImages,
      hasCustomImages: true,
      fallbackImageUrl,
    };
  }

  return {
    imageUrl: fallbackImageUrl,
    images: [fallbackImageUrl],
    hasCustomImages: false,
    fallbackImageUrl,
  };
}
