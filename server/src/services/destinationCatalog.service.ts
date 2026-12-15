import fs from "node:fs";
import { DESTINATIONS_JSON_PATH } from "../config/env.js";
import {
  getAnhDiaDiemMtimeMs,
  resolveDestinationImages,
  resolveMacroRegion,
} from "../data/destinationImages.js";
import type { DestinationDTO, MacroRegion } from "../types/contracts.js";

interface RawDestination {
  id: string;
  name: string;
  province: string;
  region: string;
  lat: number;
  lng: number;
  tags: string[];
  best_months: number[];
  rainy_months: number[];
  min_days: number;
  recommended_days: number[];
  daily_cost_vnd: {
    budget: number;
    balanced: number;
    experience: number;
  };
  highlights: string[];
  signature_foods: string[];
  description: string;
}

let cachedCatalog: DestinationDTO[] | null = null;
let cachedById: Map<string, DestinationDTO> | null = null;
let cachedCatalogMtimeMs = -2;

function normalizeVi(text: string): string {
  return text
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function loadDestinationCatalog(): DestinationDTO[] {
  const currentImgDirMtime = getAnhDiaDiemMtimeMs();
  if (cachedCatalog && cachedCatalogMtimeMs === currentImgDirMtime) {
    return cachedCatalog;
  }

  const rawText = fs.readFileSync(DESTINATIONS_JSON_PATH, "utf-8");
  const rawItems = JSON.parse(rawText) as RawDestination[];

  cachedCatalog = rawItems.map((d) => {
    const resolved = resolveDestinationImages(d.id, d.region, d.tags);
    return {
      id: d.id,
      name: d.name,
      province: d.province,
      region: d.region,
      macroRegion: resolveMacroRegion(d.region),
      lat: d.lat,
      lng: d.lng,
      tags: d.tags,
      bestMonths: d.best_months,
      rainyMonths: d.rainy_months,
      minDays: d.min_days,
      recommendedDays: d.recommended_days,
      dailyCostVnd: d.daily_cost_vnd,
      highlights: d.highlights,
      signatureFoods: d.signature_foods,
      description: d.description,
      imageUrl: resolved.imageUrl,
      images: resolved.images,
      hasCustomImages: resolved.hasCustomImages,
      fallbackImageUrl: resolved.fallbackImageUrl,
    };
  });

  cachedById = new Map(cachedCatalog.map((item) => [item.id, item]));
  cachedCatalogMtimeMs = currentImgDirMtime;
  return cachedCatalog;
}

export function getDestinationById(id: string): DestinationDTO | null {
  const currentImgDirMtime = getAnhDiaDiemMtimeMs();
  if (!cachedById || cachedCatalogMtimeMs !== currentImgDirMtime) {
    loadDestinationCatalog();
  }
  return cachedById?.get(id) ?? null;
}

export function filterDestinations(params: {
  search?: string;
  macroRegion?: MacroRegion;
  region?: string;
  tag?: string;
  month?: number;
  page?: number;
  limit?: number;
  favoriteIds?: Set<string>;
}): {
  items: DestinationDTO[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  availableTags: string[];
} {
  const all = loadDestinationCatalog();
  const tagCounts = new Map<string, number>();
  for (const d of all) {
    for (const t of d.tags) {
      tagCounts.set(t, (tagCounts.get(t) ?? 0) + 1);
    }
  }
  const availableTags = [...tagCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 16)
    .map(([t]) => t);

  let filtered = all;

  if (params.macroRegion) {
    filtered = filtered.filter((d) => d.macroRegion === params.macroRegion);
  }
  if (params.region) {
    const targetRegion = normalizeVi(params.region);
    filtered = filtered.filter((d) => normalizeVi(d.region) === targetRegion);
  }
  if (params.tag) {
    const targetTag = normalizeVi(params.tag);
    filtered = filtered.filter((d) => d.tags.some((t) => normalizeVi(t) === targetTag));
  }
  if (params.month) {
    filtered = filtered.filter((d) => d.bestMonths.includes(params.month!));
  }
  if (params.search) {
    const q = normalizeVi(params.search);
    filtered = filtered.filter(
      (d) =>
        normalizeVi(d.name).includes(q) ||
        normalizeVi(d.province).includes(q) ||
        normalizeVi(d.region).includes(q) ||
        normalizeVi(d.description).includes(q) ||
        d.tags.some((t) => normalizeVi(t).includes(q))
    );
  }

  const total = filtered.length;
  const page = Math.max(1, params.page ?? 1);
  const limit = Math.max(1, Math.min(100, params.limit ?? 65));
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const start = (page - 1) * limit;
  const sliced = filtered.slice(start, start + limit).map((d) => ({
    ...d,
    isFavorite: params.favoriteIds ? params.favoriteIds.has(d.id) : false,
  }));

  return {
    items: sliced,
    total,
    page,
    limit,
    totalPages,
    availableTags,
  };
}
