import { useMemo, useState } from 'react';
import { Check, Copy, Image as ImageIcon, Sparkles, X } from 'lucide-react';
import type { CatererBusiness } from '../../types/menuslip';

interface ImageImporterModalProps {
  open: boolean;
  business: CatererBusiness;
  onApply: (patch: {
    sectionImages: Record<string, string>;
    updatedDishes?: CatererBusiness['dishes'];
    updatedBulkItems?: CatererBusiness['bulkItems'];
    updatedPackages?: CatererBusiness['packages'];
    enableDishImages?: boolean;
  }, summary: string) => void;
  onClose: () => void;
}

interface SectionEntry {
  key: string;
  label: string;
  itemCount: number;
}

function normalizeMatchKey(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function extractJsonText(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) return fenced[1].trim();
  return trimmed;
}

function isValidHttpUrl(val: unknown): val is string {
  if (typeof val !== 'string') return false;
  const t = val.trim();
  return /^https?:\/\/.+/i.test(t) && t.length <= 2048;
}

export function ImageImporterModal({
  open,
  business,
  onApply,
  onClose,
}: ImageImporterModalProps) {
  const [promptMode, setPromptMode] = useState<'sections' | 'sections-and-dishes'>('sections');
  const [jsonInput, setJsonInput] = useState('');
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [autoEnablePhotos, setAutoEnablePhotos] = useState(!business.enableDishImages);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const sections = useMemo<SectionEntry[]>(() => {
    const map = new Map<string, SectionEntry>();

    // 1. Package slots (primary category IDs & labels)
    for (const pkg of business.packages) {
      for (const slot of pkg.slots) {
        const key = slot.categoryId;
        const label = (slot.shortLabel || slot.label || key).trim();
        if (!map.has(key)) {
          map.set(key, { key, label, itemCount: 0 });
        }
      }
    }

    // 2. Dish categories
    for (const dish of business.dishes) {
      const key = dish.categoryId;
      const existing = map.get(key);
      if (existing) {
        existing.itemCount += 1;
      } else {
        map.set(key, { key, label: key, itemCount: 1 });
      }
    }

    // 3. Bulk catalog categories (if bulk/hybrid)
    for (const item of business.bulkItems ?? []) {
      const cat = item.category.trim() || 'Menu Items';
      const existing = map.get(cat);
      if (existing) {
        existing.itemCount += 1;
      } else {
        map.set(cat, { key: cat, label: cat, itemCount: 1 });
      }
    }

    return Array.from(map.values());
  }, [business.packages, business.dishes, business.bulkItems]);

  const aiPromptText = useMemo(() => {
    const sectionList = sections.map((s, idx) => `${idx + 1}. ${s.label}`).join('\n');
    const exampleSections = sections
      .slice(0, 3)
      .map((s) => `    "${s.label}": "https://example.com/direct-image.jpg"`)
      .join(',\n');

    if (promptMode === 'sections') {
      return `Search Google / the web for direct, working, high-resolution, publicly accessible food/catering image URLs for each menu section below for an Indian catering menu (${business.brandName || 'Catering'}).

RULES:
- Return ONLY direct image URLs (e.g. ending in .jpg, .jpeg, .png, .webp, or direct Unsplash/Wikimedia/CDN image links that render in an <img> tag).
- Do NOT return Google search redirect links (google.com/url), webpage links, Pinterest, Instagram, or watermarked stock previews.
- Reply with ONLY valid JSON — no explanation, no extra text.

SECTIONS:
${sectionList || '1. Starters\n2. Main Course'}

EXACT JSON FORMAT:
{
  "sections": {
${exampleSections || '    "Starters": "https://example.com/starters.jpg"'}
  }
}`;
    }

    const dishNames = [
      ...business.dishes.map((d) => d.name),
      ...(business.bulkItems ?? []).map((b) => b.name),
    ].slice(0, 80);

    return `Search Google / the web for direct, working, high-resolution, publicly accessible food/catering image URLs for the sections and dishes below (${business.brandName || 'Catering'}).

RULES:
- Return ONLY direct image URLs (ending in .jpg, .jpeg, .png, .webp, or direct CDN image links that render in an <img> tag).
- Do NOT return google.com/url links, webpage links, Pinterest, Instagram, or watermarked previews.
- Reply with ONLY valid JSON — no explanation, no extra text.

SECTIONS:
${sectionList || '1. Starters'}

DISHES:
${dishNames.map((n, i) => `${i + 1}. ${n}`).join('\n') || '1. Paneer Tikka'}

EXACT JSON FORMAT:
{
  "sections": {
${exampleSections || '    "Starters": "https://example.com/starters.jpg"'}
  },
  "dishes": {
    "${dishNames[0] || 'Paneer Tikka'}": "https://example.com/paneer-tikka.jpg"
  }
}`;
  }, [sections, promptMode, business.brandName, business.dishes, business.bulkItems]);

  const parsedPreview = useMemo(() => {
    const raw = extractJsonText(jsonInput);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return { error: 'JSON must be an object like { "sections": { ... } }.' };
      }
      const obj = parsed as Record<string, unknown>;
      const rawSections: Record<string, unknown> =
        obj.sections && typeof obj.sections === 'object' && !Array.isArray(obj.sections)
          ? (obj.sections as Record<string, unknown>)
          : !obj.dishes
            ? obj
            : {};
      const rawDishes: Record<string, unknown> =
        obj.dishes && typeof obj.dishes === 'object' && !Array.isArray(obj.dishes)
          ? (obj.dishes as Record<string, unknown>)
          : {};

      const sectionLookup = new Map<string, string>();
      for (const s of sections) {
        sectionLookup.set(normalizeMatchKey(s.key), s.key);
        sectionLookup.set(normalizeMatchKey(s.label), s.key);
      }

      const matchedSections: Record<string, string> = {};
      for (const [k, v] of Object.entries(rawSections)) {
        if (!isValidHttpUrl(v)) continue;
        const targetKey = sectionLookup.get(normalizeMatchKey(k));
        if (targetKey) {
          matchedSections[targetKey] = v.trim();
        }
      }

      const dishLookup = new Map<string, string>();
      for (const [k, v] of Object.entries(rawDishes)) {
        if (!isValidHttpUrl(v)) continue;
        dishLookup.set(normalizeMatchKey(k), v.trim());
      }

      let matchedDishCount = 0;
      for (const d of business.dishes) {
        if (dishLookup.has(normalizeMatchKey(d.name))) matchedDishCount += 1;
      }
      for (const b of business.bulkItems ?? []) {
        if (dishLookup.has(normalizeMatchKey(b.name))) matchedDishCount += 1;
      }

      return {
        matchedSections,
        sectionCount: Object.keys(matchedSections).length,
        dishLookup,
        matchedDishCount,
      };
    } catch {
      return { error: 'Invalid JSON syntax. Paste only the JSON block from AI.' };
    }
  }, [jsonInput, sections, business.dishes, business.bulkItems]);

  if (!open) return null;

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(aiPromptText);
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleImport = () => {
    if (!parsedPreview || 'error' in parsedPreview) {
      setErrorMsg(parsedPreview?.error ?? 'Paste valid JSON first.');
      return;
    }
    if (parsedPreview.sectionCount === 0 && parsedPreview.matchedDishCount === 0) {
      setErrorMsg('No section or dish names matched your menu. Check the section names in JSON.');
      return;
    }

    const nextSectionImages: Record<string, string> = {
      ...(business.sectionImages ?? {}),
      ...parsedPreview.matchedSections,
    };

    const updatedPackages = business.packages.map((pkg) => ({
      ...pkg,
      slots: pkg.slots.map((slot) => {
        const matched = parsedPreview.matchedSections[slot.categoryId];
        return matched ? { ...slot, imageUrl: matched } : slot;
      }),
    }));

    const updatedDishes =
      parsedPreview.matchedDishCount > 0
        ? business.dishes.map((d) => {
            const url = parsedPreview.dishLookup.get(normalizeMatchKey(d.name));
            return url ? { ...d, imageUrl: url } : d;
          })
        : undefined;

    const updatedBulkItems =
      parsedPreview.matchedDishCount > 0 && business.bulkItems
        ? business.bulkItems.map((b) => {
            const url = parsedPreview.dishLookup.get(normalizeMatchKey(b.name));
            return url ? { ...b, imageUrl: url } : b;
          })
        : undefined;

    const parts: string[] = [];
    if (parsedPreview.sectionCount > 0) parts.push(`${parsedPreview.sectionCount} section images`);
    if (parsedPreview.matchedDishCount > 0) parts.push(`${parsedPreview.matchedDishCount} dish images`);

    onApply(
      {
        sectionImages: nextSectionImages,
        updatedPackages,
        ...(updatedDishes ? { updatedDishes } : {}),
        ...(updatedBulkItems ? { updatedBulkItems } : {}),
        ...(autoEnablePhotos ? { enableDishImages: true } : {}),
      },
      `Attached ${parts.join(' & ')}`
    );
    setJsonInput('');
    setErrorMsg(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-[680px] flex-col overflow-hidden rounded-[20px] border border-black/[0.08] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#ececef] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#f0f7ff] text-[#0066cc]">
              <Sparkles className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-[16px] font-semibold text-[#1d1d1f]">
                AI Bulk Image Importer
              </h3>
              <p className="text-[12px] text-[#6e6e73]">
                Copy prompt for AI → search Google direct links → paste JSON to auto-attach
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 items-center justify-center rounded-full text-[#6e6e73] hover:bg-[#f2f2f7] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Step 1: Prompt Builder */}
          <div className="rounded-[14px] border border-[#e5e5ea] bg-[#fafafc] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[13.5px] font-semibold text-[#1d1d1f]">
                  Step 1 · Copy AI Image Prompt ({sections.length} sections)
                </p>
                <p className="text-[11.5px] text-[#6e6e73]">
                  Paste this into Gemini / ChatGPT / Perplexity with web search ON.
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPromptMode('sections')}
                  className={`h-[30px] rounded-full px-3 text-[11.5px] font-medium cursor-pointer ${
                    promptMode === 'sections'
                      ? 'bg-[#1d1d1f] text-white'
                      : 'border border-[#d2d2d7] bg-white text-[#424245]'
                  }`}
                >
                  Sections Only
                </button>
                <button
                  type="button"
                  onClick={() => setPromptMode('sections-and-dishes')}
                  className={`h-[30px] rounded-full px-3 text-[11.5px] font-medium cursor-pointer ${
                    promptMode === 'sections-and-dishes'
                      ? 'bg-[#1d1d1f] text-white'
                      : 'border border-[#d2d2d7] bg-white text-[#424245]'
                  }`}
                >
                  Sections + Dishes
                </button>
              </div>
            </div>

            <pre className="max-h-[150px] overflow-y-auto rounded-[10px] border border-[#e5e5ea] bg-white p-3 text-[11.5px] leading-[1.45] text-[#424245] whitespace-pre-wrap font-mono">
              {aiPromptText}
            </pre>

            <button
              type="button"
              onClick={handleCopyPrompt}
              className="inline-flex h-[38px] items-center gap-1.5 rounded-[10px] bg-[#0071e3] px-4 text-[13px] font-medium text-white hover:bg-[#0062c4] cursor-pointer"
            >
              {copiedPrompt ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Prompt Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copy AI Image Prompt</span>
                </>
              )}
            </button>
          </div>

          {/* Step 2: Paste JSON */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="ai-image-json-input"
                className="text-[13.5px] font-semibold text-[#1d1d1f]"
              >
                Step 2 · Paste AI JSON Output
              </label>
              {parsedPreview && !('error' in parsedPreview) && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#e8f7ee] px-2.5 py-0.5 text-[11.5px] font-medium text-[#167c3b]">
                  <Check className="h-3 w-3" aria-hidden="true" />
                  {parsedPreview.sectionCount} sections
                  {parsedPreview.matchedDishCount > 0
                    ? ` · ${parsedPreview.matchedDishCount} dishes`
                    : ''}{' '}
                  matched
                </span>
              )}
            </div>

            <textarea
              id="ai-image-json-input"
              rows={7}
              value={jsonInput}
              onChange={(e) => {
                setJsonInput(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder={`{\n  "sections": {\n    "${sections[0]?.label || 'Starters'}": "https://..."\n  }\n}`}
              className="w-full rounded-[12px] border border-[#d2d2d7] bg-white p-3 font-mono text-[12px] text-[#1d1d1f] focus:border-[#0071e3] focus:outline-none"
            />

            {((parsedPreview && 'error' in parsedPreview && jsonInput.trim()) || errorMsg) && (
              <p className="rounded-[8px] bg-[#fff2f2] px-3 py-2 text-[12px] font-medium text-[#d70015]">
                {errorMsg || (parsedPreview && 'error' in parsedPreview ? parsedPreview.error : '')}
              </p>
            )}

            <label className="flex items-center gap-2 pt-1 text-[12.5px] text-[#1d1d1f] cursor-pointer">
              <input
                type="checkbox"
                checked={autoEnablePhotos}
                onChange={(e) => setAutoEnablePhotos(e.target.checked)}
                className="h-4 w-4 accent-[#0071e3]"
              />
              <span>Enable &ldquo;Dish &amp; Section Photos&rdquo; on customer slip</span>
            </label>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-[#ececef] bg-[#fafafc] px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="h-[38px] rounded-[10px] border border-[#d2d2d7] bg-white px-4 text-[13px] font-medium text-[#1d1d1f] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleImport}
            disabled={!jsonInput.trim()}
            className="inline-flex h-[38px] items-center gap-1.5 rounded-[10px] bg-[#167c3b] px-4 text-[13px] font-semibold text-white hover:bg-[#126630] disabled:opacity-45 cursor-pointer"
          >
            <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Import &amp; Attach Images</span>
          </button>
        </div>
      </div>
    </div>
  );
}
