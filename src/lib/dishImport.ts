import type {
  CatererBusiness,
  DishDiet,
  DishItem,
  SlotRule,
} from '../types/menuslip';
import {
  estimateBusinessByteSize,
  MAX_DISHES,
  slugifyBrandName,
} from './catererStore';

export { MAX_DISHES };
export const MAX_DOC_BYTES_WARN = 920_000;

export type DishImportMode = 'merge' | 'replace';
export type DetectedDishFormat = 'json' | 'csv' | 'list';

export interface DishImportOptions {
  defaultCategoryId: string;
  mode: DishImportMode;
  forcePureVeg?: boolean;
}

export interface DishBatchResult {
  format: DetectedDishFormat;
  parsedCount: number;
  addedCount: number;
  updatedCount: number;
  skippedDuplicates: number;
  truncatedCount: number;
  nextDishes: DishItem[];
  previewDishes: DishItem[];
  unknownCategoryIds: string[];
  unknownPackageIds: string[];
  warnings: string[];
  estimatedBytes: number;
  exceedsByteLimit: boolean;
  error?: string;
}

export interface CategorySummary {
  id: string;
  label: string;
}

export function getBusinessCategorySummaries(
  business: CatererBusiness
): CategorySummary[] {
  const map = new Map<string, string>();
  for (const pkg of business.packages) {
    for (const slot of pkg.slots) {
      if (!map.has(slot.categoryId)) {
        map.set(slot.categoryId, slot.shortLabel || slot.label || slot.categoryId);
      }
    }
  }
  return Array.from(map.entries()).map(([id, label]) => ({ id, label }));
}

export function formatBytesCompact(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 100) return `${kb.toFixed(1)} KB`;
  return `${Math.round(kb)} KB`;
}

export function buildDishOnlyAiPrompt(business: CatererBusiness): string {
  const categories = getBusinessCategorySummaries(business);
  const categoryLines =
    categories.length > 0
      ? categories
          .map((c) => `  - "${c.id}" (${c.label})`)
          .join('\n')
      : '  - "starters" (Starters)\n  - "main-course" (Main Course)\n  - "desserts" (Desserts)';

  const packageLines =
    business.packages.length > 0
      ? business.packages
          .map((p) => `  - "${p.id}" (${p.name})`)
          .join('\n')
      : '  (No packages yet)';

  const pureVegNote = business.isPureVeg
    ? 'This business is PURE VEG — set "diet": "veg" for every dish.'
    : 'Use "diet": "veg" | "non-veg" | "egg" based strictly on the dish.';

  const jainLabel = (business.dietOptionLabel || 'Jain').trim();

  return `You are extracting dishes for "${business.brandName}" into a clean Menuslip Dish Batch JSON array.

CRITICAL ANTI-HALLUCINATION & BATCHING RULES:
1. Extract ONLY real dishes present in my attached PDF/image/text. NEVER invent, guess, or add filler dishes.
2. Output RAW JSON ONLY (a single JSON array [...]). No markdown, no explanations, no extra commentary.
3. If the menu has more than 200 dishes, DO NOT try to output all of them at once. Output them in clean batches of 150-200 dishes per reply (stop cleanly at a section boundary and wait for me to say "next batch").
4. Preserve dish names accurately (English, Hindi, or regional script as written). Max 80 chars per name.
5. ${pureVegNote}
6. Set "jainAvailable": true ONLY if the source explicitly marks ${jainLabel} availability for that dish; otherwise false.

EXACT EXISTING SECTION IDs ("categoryId" — reuse these verbatim; only invent a new lowercase-slug if a brand-new section exists in the source):
${categoryLines}

EXACT EXISTING PACKAGE IDs (optional "packageIds" — omit or leave [] if dish is available in ALL packages):
${packageLines}

OUTPUT SCHEMA (JSON array):
[
  {
    "categoryId": "exact-section-id",
    "name": "Dish Name",
    "diet": "veg",
    "jainAvailable": false,
    "packageIds": [],
    "premiumUpgradePerGuest": 0,
    "note": ""
  }
]

Notes:
- You may omit "id", "packageIds", "premiumUpgradePerGuest", and "note" when empty/0 to save tokens and fit more dishes cleanly.
- If a line has a surcharge like "+Rs 40/pax", put 40 in "premiumUpgradePerGuest".
- Output batch 1 now.`;
}

export const SAMPLE_DISH_JSON = `[
  { "categoryId": "starters", "name": "Paneer Tikka Angara", "diet": "veg", "jainAvailable": true },
  { "categoryId": "starters", "name": "Crispy Corn Chilli Pepper", "diet": "veg", "jainAvailable": false },
  { "categoryId": "main-course", "name": "Dal Makhani Slow Cooked", "diet": "veg", "jainAvailable": false, "note": "Overnight simmered" },
  { "categoryId": "desserts", "name": "Kesar Rasmalai", "diet": "veg", "jainAvailable": true }
]`;

export const SAMPLE_DISH_LIST = `# starters
Paneer Tikka Angara | veg | jain | Charcoal roasted
Crispy Corn Chilli Pepper | veg
Hara Bhara Kebab | veg | jain

# main-course
Dal Makhani | veg | | Slow cooked overnight
Paneer Lababdar | veg | jain

# desserts
Kesar Rasmalai | veg | jain
Gulab Jamun Rabri | veg`;

function asRecord(val: unknown): Record<string, unknown> | null {
  return val && typeof val === 'object' && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : null;
}

function asString(val: unknown, fallback = ''): string {
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'number' && Number.isFinite(val)) return String(val);
  return fallback;
}

function asNumber(val: unknown, fallback = 0): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const cleaned = val.replace(/[^0-9.\-]/g, '');
    const parsed = Number.parseFloat(cleaned);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function normalizeDiet(val: unknown, forcePureVeg?: boolean): DishDiet {
  if (forcePureVeg) return 'veg';
  const raw = asString(val, 'veg').toLowerCase();
  if (raw === 'non-veg' || raw === 'nonveg' || raw === 'non veg' || raw === 'nv') {
    return 'non-veg';
  }
  if (raw === 'egg' || raw === 'eggetarian') return 'egg';
  return 'veg';
}

function normalizeBool(val: unknown): boolean {
  if (typeof val === 'boolean') return val;
  const s = asString(val, '').toLowerCase();
  return s === 'true' || s === 'yes' || s === 'y' || s === '1' || s === 'jain';
}

function stripCodeFences(input: string): string {
  const trimmed = input.trim();
  const match = trimmed.match(/^```(?:json|csv|txt|text)?\s*([\s\S]*?)\s*```$/i);
  return match ? match[1].trim() : trimmed;
}

function normalizeDishKey(categoryId: string, name: string): string {
  return `${categoryId.trim().toLowerCase()}::${name.trim().toLowerCase().replace(/\s+/g, ' ')}`;
}

function labelFromCategoryId(categoryId: string): string {
  return categoryId
    .split('-')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function parseCsvLine(line: string, delimiter: ',' | '\t' | '|'): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function parseJsonDishes(
  cleaned: string,
  defaultCategoryId: string,
  validPkgIds: Set<string>,
  unknownPkgIds: Set<string>,
  forcePureVeg?: boolean
): { dishes: DishItem[]; error?: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch (err) {
    return {
      dishes: [],
      error: `Invalid JSON: ${err instanceof Error ? err.message : 'could not parse input'}.`,
    };
  }

  let rawList: unknown[] | null = null;
  if (Array.isArray(parsed)) {
    rawList = parsed;
  } else {
    const obj = asRecord(parsed);
    if (obj) {
      if (Array.isArray(obj.dishes)) rawList = obj.dishes;
      else if (Array.isArray(obj.menu)) rawList = obj.menu;
      else if (Array.isArray(obj.items)) rawList = obj.items;
    }
  }

  if (!rawList) {
    return {
      dishes: [],
      error: 'Expected a JSON array [...] or an object with a "dishes": [...] array.',
    };
  }

  const dishes: DishItem[] = [];
  rawList.forEach((entry, idx) => {
    const obj = asRecord(entry);
    if (!obj) return;
    const name = asString(obj.name ?? obj.title ?? obj.dish, '').slice(0, 80);
    if (!name) return;

    const rawCat = asString(obj.categoryId ?? obj.category ?? obj.section, defaultCategoryId);
    const categoryId = slugifyBrandName(rawCat || defaultCategoryId, 48) || defaultCategoryId;
    const diet = normalizeDiet(obj.diet ?? obj.type, forcePureVeg);
    const jainAvailable = diet === 'veg' ? normalizeBool(obj.jainAvailable ?? obj.jain) : false;

    const premiumRaw = obj.premiumUpgradePerGuest ?? obj.extraRate ?? obj.surcharge ?? obj.premium;
    const premiumNum =
      premiumRaw !== undefined && premiumRaw !== null && premiumRaw !== ''
        ? Math.max(0, Math.round(asNumber(premiumRaw, 0)))
        : 0;

    const note = asString(obj.note ?? obj.description, '').slice(0, 120);

    let rawPkgList: string[] = [];
    if (Array.isArray(obj.packageIds)) {
      rawPkgList = obj.packageIds
        .map((p) => slugifyBrandName(asString(p, ''), 48))
        .filter(Boolean);
    } else if (typeof obj.packageIds === 'string' && obj.packageIds.trim()) {
      rawPkgList = obj.packageIds
        .split(/[;,]+/)
        .map((p) => slugifyBrandName(p.trim(), 48))
        .filter(Boolean);
    }
    const cleanPkgIds: string[] = [];
    for (const pid of rawPkgList) {
      if (validPkgIds.has(pid)) {
        if (!cleanPkgIds.includes(pid)) cleanPkgIds.push(pid);
      } else {
        unknownPkgIds.add(pid);
      }
    }

    const explicitId = asString(obj.id, '');
    const id = explicitId
      ? slugifyBrandName(explicitId, 56)
      : `${categoryId.slice(0, 12)}-${slugifyBrandName(name, 28) || idx + 1}`;

    dishes.push({
      id: id || `dish-${idx + 1}`,
      categoryId,
      name,
      diet,
      jainAvailable,
      ...(cleanPkgIds.length > 0 ? { packageIds: cleanPkgIds } : {}),
      ...(premiumNum > 0 ? { premiumUpgradePerGuest: premiumNum } : {}),
      ...(note ? { note } : {}),
    });
  });

  return { dishes };
}

function parseCsvDishes(
  cleaned: string,
  defaultCategoryId: string,
  validPkgIds: Set<string>,
  unknownPkgIds: Set<string>,
  forcePureVeg?: boolean
): { dishes: DishItem[]; error?: string } {
  const lines = cleaned
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length === 0) return { dishes: [] };

  const delimiter: ',' | '\t' = lines[0].includes('\t') ? '\t' : ',';
  const firstCols = parseCsvLine(lines[0], delimiter).map((c) => c.toLowerCase());
  const looksLikeHeader =
    firstCols.some((c) =>
      ['name', 'dish', 'dish name', 'category', 'categoryid', 'section', 'diet', 'jain', 'note'].includes(c)
    );

  let idxName = 0;
  let idxCat = -1;
  let idxDiet = -1;
  let idxJain = -1;
  let idxNote = -1;
  let idxPremium = -1;
  let idxPkgs = -1;
  let startRow = 0;

  if (looksLikeHeader) {
    startRow = 1;
    idxName = firstCols.findIndex((c) => c === 'name' || c === 'dish' || c === 'dish name' || c === 'item');
    idxCat = firstCols.findIndex((c) => c === 'categoryid' || c === 'category' || c === 'section' || c === 'course');
    idxDiet = firstCols.findIndex((c) => c === 'diet' || c === 'type');
    idxJain = firstCols.findIndex((c) => c === 'jain' || c === 'jainavailable');
    idxNote = firstCols.findIndex((c) => c === 'note' || c === 'description');
    idxPremium = firstCols.findIndex((c) =>
      c.includes('premium') || c.includes('surcharge') || c.includes('extra')
    );
    idxPkgs = firstCols.findIndex((c) => c.includes('package'));
    if (idxName === -1) {
      return {
        dishes: [],
        error: 'CSV header is missing a "name" (or "dish") column.',
      };
    }
  } else {
    // Headerless CSV fallback: name[, category[, diet[, note]]]
    idxName = 0;
    idxCat = firstCols.length >= 2 ? 1 : -1;
    idxDiet = firstCols.length >= 3 ? 2 : -1;
    idxNote = firstCols.length >= 4 ? 3 : -1;
  }

  const dishes: DishItem[] = [];
  for (let i = startRow; i < lines.length; i += 1) {
    const cols = parseCsvLine(lines[i], delimiter);
    const name = (cols[idxName] ?? '').trim().slice(0, 80);
    if (!name) continue;
    const rawCat = idxCat >= 0 ? cols[idxCat] : '';
    const categoryId = slugifyBrandName(rawCat || defaultCategoryId, 48) || defaultCategoryId;
    const diet = idxDiet >= 0 ? normalizeDiet(cols[idxDiet], forcePureVeg) : 'veg';
    const jainAvailable =
      diet === 'veg' && idxJain >= 0 ? normalizeBool(cols[idxJain]) : false;
    const note = idxNote >= 0 ? (cols[idxNote] ?? '').trim().slice(0, 120) : '';
    const premiumNum =
      idxPremium >= 0 ? Math.max(0, Math.round(asNumber(cols[idxPremium], 0))) : 0;

    const cleanPkgIds: string[] = [];
    if (idxPkgs >= 0 && cols[idxPkgs]) {
      cols[idxPkgs]
        .split(/[;|]+/)
        .map((p) => slugifyBrandName(p.trim(), 48))
        .filter(Boolean)
        .forEach((pid) => {
          if (validPkgIds.has(pid)) {
            if (!cleanPkgIds.includes(pid)) cleanPkgIds.push(pid);
          } else {
            unknownPkgIds.add(pid);
          }
        });
    }

    dishes.push({
      id: `${categoryId.slice(0, 12)}-${slugifyBrandName(name, 28) || i}`,
      categoryId,
      name,
      diet,
      jainAvailable,
      ...(cleanPkgIds.length > 0 ? { packageIds: cleanPkgIds } : {}),
      ...(premiumNum > 0 ? { premiumUpgradePerGuest: premiumNum } : {}),
      ...(note ? { note } : {}),
    });
  }

  return { dishes };
}

function parsePlainListDishes(
  cleaned: string,
  defaultCategoryId: string,
  forcePureVeg?: boolean
): { dishes: DishItem[] } {
  const lines = cleaned.split(/\r?\n/);
  let currentCat = defaultCategoryId;
  const dishes: DishItem[] = [];

  lines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim();
    if (!trimmed) return;

    // Heading line sets active category: "# starters" or "## Main Course" or "[starters]"
    const headingMatch = trimmed.match(/^(?:#{1,3}\s+(.+)|\[([^\]]+)\])$/);
    if (headingMatch) {
      const heading = (headingMatch[1] || headingMatch[2] || '').trim();
      const slug = slugifyBrandName(heading, 48);
      if (slug) currentCat = slug;
      return;
    }

    // Strip leading bullets or numbering like "1. " or "- " or "• "
    const stripped = trimmed.replace(/^(?:\d+[.)]\s*|[-*•]\s+)/, '').trim();
    if (!stripped) return;

    // Pipe format: Name | diet | jain | note | +premium
    const parts = stripped.split('|').map((p) => p.trim());
    const name = (parts[0] ?? '').slice(0, 80);
    if (!name) return;

    const diet = parts[1] ? normalizeDiet(parts[1], forcePureVeg) : 'veg';
    const part2Lower = (parts[2] ?? '').toLowerCase();
    const jainAvailable =
      diet === 'veg' &&
      (part2Lower === 'jain' || part2Lower === 'yes' || part2Lower === 'true');
    const note = (parts[3] ?? '').slice(0, 120);
    const premiumNum = parts[4] ? Math.max(0, Math.round(asNumber(parts[4], 0))) : 0;

    dishes.push({
      id: `${currentCat.slice(0, 12)}-${slugifyBrandName(name, 28) || idx + 1}`,
      categoryId: currentCat,
      name,
      diet,
      jainAvailable,
      ...(premiumNum > 0 ? { premiumUpgradePerGuest: premiumNum } : {}),
      ...(note ? { note } : {}),
    });
  });

  return { dishes };
}

function makeUniqueId(baseId: string, usedIds: Set<string>): string {
  const safeBase = (slugifyBrandName(baseId, 52) || 'dish').slice(0, 52);
  let candidate = safeBase;
  let counter = 2;
  while (usedIds.has(candidate)) {
    candidate = `${safeBase}-${counter}`;
    counter += 1;
  }
  usedIds.add(candidate);
  return candidate;
}

export function detectDishFormat(rawText: string): DetectedDishFormat {
  const cleaned = stripCodeFences(rawText);
  if (!cleaned) return 'json';
  if (cleaned.startsWith('[') || cleaned.startsWith('{')) return 'json';
  const lines = cleaned.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return 'list';
  const first = lines[0].trim();
  if (first.startsWith('#') || first.startsWith('[') || first.includes('|')) {
    return 'list';
  }
  if (first.includes('\t')) return 'csv';
  if (first.includes(',') && lines.length >= 2) {
    const low = first.toLowerCase();
    if (
      low.includes('name') ||
      low.includes('dish') ||
      low.includes('category') ||
      low.includes('diet')
    ) {
      return 'csv';
    }
    const commaCountFirst = (first.match(/,/g) ?? []).length;
    const commaCountSecond = (lines[1].match(/,/g) ?? []).length;
    if (commaCountFirst >= 1 && commaCountFirst === commaCountSecond) {
      return 'csv';
    }
  }
  return 'list';
}

export function parseDishBatch(
  rawText: string,
  business: CatererBusiness,
  options: DishImportOptions
): DishBatchResult {
  const cleaned = stripCodeFences(rawText);
  const existingCategories = new Set(
    getBusinessCategorySummaries(business).map((c) => c.id)
  );
  const fallbackCategory =
    options.defaultCategoryId ||
    getBusinessCategorySummaries(business)[0]?.id ||
    'starters';
  const validPkgIds = new Set(business.packages.map((p) => p.id));
  const unknownPkgIds = new Set<string>();
  const warnings: string[] = [];

  if (!cleaned) {
    const estimatedBytes = estimateBusinessByteSize(business);
    return {
      format: 'json',
      parsedCount: 0,
      addedCount: 0,
      updatedCount: 0,
      skippedDuplicates: 0,
      truncatedCount: 0,
      nextDishes: business.dishes,
      previewDishes: [],
      unknownCategoryIds: [],
      unknownPackageIds: [],
      warnings: [],
      estimatedBytes,
      exceedsByteLimit: estimatedBytes > MAX_DOC_BYTES_WARN,
    };
  }

  const format = detectDishFormat(cleaned);
  let incomingDishes: DishItem[] = [];
  let parseError: string | undefined;

  if (format === 'json') {
    const res = parseJsonDishes(
      cleaned,
      fallbackCategory,
      validPkgIds,
      unknownPkgIds,
      options.forcePureVeg
    );
    incomingDishes = res.dishes;
    parseError = res.error;
  } else if (format === 'csv') {
    const res = parseCsvDishes(
      cleaned,
      fallbackCategory,
      validPkgIds,
      unknownPkgIds,
      options.forcePureVeg
    );
    incomingDishes = res.dishes;
    parseError = res.error;
  } else {
    const res = parsePlainListDishes(
      cleaned,
      fallbackCategory,
      options.forcePureVeg
    );
    incomingDishes = res.dishes;
  }

  if (parseError) {
    const estimatedBytes = estimateBusinessByteSize(business);
    return {
      format,
      parsedCount: 0,
      addedCount: 0,
      updatedCount: 0,
      skippedDuplicates: 0,
      truncatedCount: 0,
      nextDishes: business.dishes,
      previewDishes: [],
      unknownCategoryIds: [],
      unknownPackageIds: [],
      warnings: [],
      estimatedBytes,
      exceedsByteLimit: estimatedBytes > MAX_DOC_BYTES_WARN,
      error: parseError,
    };
  }

  const unknownCatSet = new Set<string>();
  for (const d of incomingDishes) {
    if (!existingCategories.has(d.categoryId)) {
      unknownCatSet.add(d.categoryId);
    }
  }

  let nextDishes: DishItem[];
  let addedCount = 0;
  let updatedCount = 0;
  let skippedDuplicates = 0;
  let truncatedCount = 0;

  if (options.mode === 'replace') {
    const usedIds = new Set<string>();
    const dedupByKey = new Set<string>();
    const out: DishItem[] = [];
    for (const d of incomingDishes) {
      const key = normalizeDishKey(d.categoryId, d.name);
      if (dedupByKey.has(key)) {
        skippedDuplicates += 1;
        continue;
      }
      if (out.length >= MAX_DISHES) {
        truncatedCount += 1;
        continue;
      }
      dedupByKey.add(key);
      out.push({ ...d, id: makeUniqueId(d.id, usedIds) });
      addedCount += 1;
    }
    nextDishes = out;
  } else {
    const out = business.dishes.map((d) => ({ ...d }));
    const usedIds = new Set(out.map((d) => d.id));
    const indexById = new Map<string, number>();
    const indexByKey = new Map<string, number>();
    out.forEach((d, idx) => {
      indexById.set(d.id, idx);
      indexByKey.set(normalizeDishKey(d.categoryId, d.name), idx);
    });

    for (const incoming of incomingDishes) {
      const key = normalizeDishKey(incoming.categoryId, incoming.name);
      const matchIdx = indexById.get(incoming.id) ?? indexByKey.get(key);
      if (matchIdx !== undefined) {
        const prev = out[matchIdx];
        const merged: DishItem = {
          ...prev,
          categoryId: incoming.categoryId,
          name: incoming.name,
          diet: incoming.diet,
          jainAvailable: incoming.jainAvailable,
          ...(incoming.packageIds ? { packageIds: incoming.packageIds } : {}),
          ...(incoming.premiumUpgradePerGuest
            ? { premiumUpgradePerGuest: incoming.premiumUpgradePerGuest }
            : {}),
          ...(incoming.note ? { note: incoming.note } : {}),
        };
        if (JSON.stringify(merged) === JSON.stringify(prev)) {
          skippedDuplicates += 1;
        } else {
          out[matchIdx] = merged;
          indexByKey.set(normalizeDishKey(merged.categoryId, merged.name), matchIdx);
          updatedCount += 1;
        }
      } else {
        if (out.length >= MAX_DISHES) {
          truncatedCount += 1;
          continue;
        }
        const uniqueId = makeUniqueId(incoming.id, usedIds);
        const created: DishItem = { ...incoming, id: uniqueId };
        const newIdx = out.length;
        out.push(created);
        indexById.set(uniqueId, newIdx);
        indexByKey.set(key, newIdx);
        addedCount += 1;
      }
    }
    nextDishes = out;
  }

  const unknownCategoryIds = Array.from(unknownCatSet);
  const unknownPackageIds = Array.from(unknownPkgIds);

  if (truncatedCount > 0) {
    warnings.push(
      `${truncatedCount} dish${truncatedCount === 1 ? '' : 'es'} skipped because the limit is ${MAX_DISHES.toLocaleString()} dishes.`
    );
  }
  if (unknownCategoryIds.length > 0) {
    warnings.push(
      `${unknownCategoryIds.length} new section${unknownCategoryIds.length === 1 ? '' : 's'} not yet in packages: ${unknownCategoryIds.slice(0, 6).join(', ')}${unknownCategoryIds.length > 6 ? '…' : ''}.`
    );
  }
  if (unknownPackageIds.length > 0) {
    warnings.push(
      `Ignored unknown package ID${unknownPackageIds.length === 1 ? '' : 's'}: ${unknownPackageIds.join(', ')}.`
    );
  }

  const estimatedBytes = estimateBusinessByteSize({
    ...business,
    dishes: nextDishes,
  });
  const exceedsByteLimit = estimatedBytes > MAX_DOC_BYTES_WARN;
  if (exceedsByteLimit) {
    warnings.push(
      `Total menu size (${formatBytesCompact(estimatedBytes)}) exceeds Firestore's 920 KB safe limit. Shorten dish notes or remove unused fields.`
    );
  }

  return {
    format,
    parsedCount: incomingDishes.length,
    addedCount,
    updatedCount,
    skippedDuplicates,
    truncatedCount,
    nextDishes,
    previewDishes: incomingDishes.slice(0, 12),
    unknownCategoryIds,
    unknownPackageIds,
    warnings,
    estimatedBytes,
    exceedsByteLimit,
  };
}

export function createMissingSlotsForCategories(
  business: CatererBusiness,
  categoryIds: string[]
): CatererBusiness {
  if (categoryIds.length === 0 || business.packages.length === 0) {
    return business;
  }
  const uniqueNew = Array.from(new Set(categoryIds.filter(Boolean)));
  return {
    ...business,
    packages: business.packages.map((pkg) => {
      const existing = new Set(pkg.slots.map((s) => s.categoryId));
      const additions: SlotRule[] = [];
      for (const cid of uniqueNew) {
        if (existing.has(cid)) continue;
        const label = labelFromCategoryId(cid);
        additions.push({
          categoryId: cid,
          label,
          shortLabel: label,
          helperText: `Choose ${label.toLowerCase()}`,
          limit: null,
          extraDishRate: 0,
          allowNonVeg: !business.isPureVeg,
        });
      }
      return additions.length > 0
        ? { ...pkg, slots: [...pkg.slots, ...additions] }
        : pkg;
    }),
  };
}
