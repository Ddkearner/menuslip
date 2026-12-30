import { useMemo, useState } from 'react';
import { AlertTriangle, Check, Copy, Image as ImageIcon, Loader2, Sparkles, X } from 'lucide-react';
import type { CatererBusiness } from '../../types/menuslip';

interface ImageImporterModalProps {
  open: boolean;
  business: CatererBusiness;
  onApply: (
    patch: {
      sectionImages: Record<string, string>;
      updatedDishes?: CatererBusiness['dishes'];
      updatedBulkItems?: CatererBusiness['bulkItems'];
      updatedPackages?: CatererBusiness['packages'];
      enableDishImages?: boolean;
    },
    summary: string
  ) => void;
  onClose: () => void;
}

interface SectionEntry {
  key: string;
  label: string;
  itemCount: number;
}

interface FailedImageEntry {
  kind: 'section' | 'dish';
  name: string;
  url: string;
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

function verifyImageUrlInBrowser(url: string, timeoutMs = 4500): Promise<boolean> {
  return new Promise((resolve) => {
    let settled = false;
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      resolve(false);
    }, timeoutMs);
    img.onload = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(img.naturalWidth > 0);
    };
    img.onerror = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(false);
    };
    img.src = url;
  });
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
  const [copiedFixPrompt, setCopiedFixPrompt] = useState(false);
  const [autoEnablePhotos, setAutoEnablePhotos] = useState(!business.enableDishImages);
  const [verifying, setVerifying] = useState(false);
  const [failedEntries, setFailedEntries] = useState<FailedImageEntry[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const sections = useMemo<SectionEntry[]>(() => {
    const map = new Map<string, SectionEntry>();

    for (const pkg of business.packages) {
      for (const slot of pkg.slots) {
        const key = slot.categoryId;
        const label = (slot.shortLabel || slot.label || key).trim();
        if (!map.has(key)) {
          map.set(key, { key, label, itemCount: 0 });
        }
      }
    }

    for (const dish of business.dishes) {
      const key = dish.categoryId;
      const existing = map.get(key);
      if (existing) {
        existing.itemCount += 1;
      } else {
        map.set(key, { key, label: key, itemCount: 1 });
      }
    }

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
      .map((s) => `    "${s.label}": "https://upload.wikimedia.org/..."`)
      .join(',\n');

    if (promptMode === 'sections') {
      return `Search Google / the web for direct, working, high-resolution, publicly accessible food/catering image URLs for each menu section below for an Indian catering menu (${business.brandName || 'Catering'}).

RULES:
- Prefer open, hotlink-friendly CDNs (Wikimedia Commons, Unsplash images.unsplash.com, Pexels images.pexels.com, Pixabay, Cloudinary). Avoid random food blogs that block hotlinking.
- Return ONLY direct image URLs (ending in .jpg, .jpeg, .png, .webp, or direct CDN image links that render in an <img> tag).
- Do NOT return Google search redirect links (google.com/url), webpage links, Pinterest, Instagram, or watermarked stock previews.
- Reply with ONLY valid JSON — no explanation, no extra text.

SECTIONS:
${sectionList || '1. Starters\n2. Main Course'}

EXACT JSON FORMAT:
{
  "sections": {
${exampleSections || '    "Starters": "https://images.unsplash.com/..."'}
  }
}`;
    }

    const dishNames = [
      ...business.dishes.map((d) => d.name),
      ...(business.bulkItems ?? []).map((b) => b.name),
    ].slice(0, 80);

    return `Search Google / the web for direct, working, high-resolution, publicly accessible food/catering image URLs for the sections and dishes below (${business.brandName || 'Catering'}).

RULES:
- Prefer open, hotlink-friendly CDNs (Wikimedia Commons, Unsplash images.unsplash.com, Pexels images.pexels.com, Pixabay). Avoid random blogs that block <img> hotlinking.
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
${exampleSections || '    "Starters": "https://images.unsplash.com/..."'}
  },
  "dishes": {
    "${dishNames[0] || 'Paneer Tikka'}": "https://upload.wikimedia.org/..."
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

      const sectionLookup = new Map<string, SectionEntry>();
      for (const s of sections) {
        sectionLookup.set(normalizeMatchKey(s.key), s);
        sectionLookup.set(normalizeMatchKey(s.label), s);
      }

      const matchedSections: Record<string, string> = {};
      const matchedSectionLabels: Record<string, string> = {};
      for (const [k, v] of Object.entries(rawSections)) {
        if (!isValidHttpUrl(v)) continue;
        const entry = sectionLookup.get(normalizeMatchKey(k));
        if (entry) {
          matchedSections[entry.key] = v.trim();
          matchedSectionLabels[entry.key] = entry.label;
        }
      }

      const dishLookup = new Map<string, string>();
      for (const [k, v] of Object.entries(rawDishes)) {
        if (!isValidHttpUrl(v)) continue;
        dishLookup.set(normalizeMatchKey(k), v.trim());
      }

      const matchedDishNames: Array<{ name: string; url: string }> = [];
      const seenDishNames = new Set<string>();
      for (const d of business.dishes) {
        const url = dishLookup.get(normalizeMatchKey(d.name));
        if (url && !seenDishNames.has(d.name)) {
          seenDishNames.add(d.name);
          matchedDishNames.push({ name: d.name, url });
        }
      }
      for (const b of business.bulkItems ?? []) {
        const url = dishLookup.get(normalizeMatchKey(b.name));
        if (url && !seenDishNames.has(b.name)) {
          seenDishNames.add(b.name);
          matchedDishNames.push({ name: b.name, url });
        }
      }

      return {
        matchedSections,
        matchedSectionLabels,
        sectionCount: Object.keys(matchedSections).length,
        dishLookup,
        matchedDishNames,
        matchedDishCount: matchedDishNames.length,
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

  const handleCopyFixPrompt = async () => {
    if (failedEntries.length === 0) return;
    const failedSections = failedEntries.filter((f) => f.kind === 'section').map((f) => f.name);
    const failedDishes = failedEntries.filter((f) => f.kind === 'dish').map((f) => f.name);

    const fixPrompt = `The previous image URLs for the items below failed to load or blocked hotlinking.
Find NEW, direct, hotlink-friendly image URLs ONLY from Wikimedia Commons (upload.wikimedia.org), Unsplash (images.unsplash.com), Pexels (images.pexels.com), or Pixabay — do NOT use food blogs or the old URLs.
Reply with ONLY valid JSON in the exact format below:
${failedSections.length > 0 ? `\nSECTIONS:\n${failedSections.map((n, i) => `${i + 1}. ${n}`).join('\n')}` : ''}
${failedDishes.length > 0 ? `\nDISHES:\n${failedDishes.map((n, i) => `${i + 1}. ${n}`).join('\n')}` : ''}

JSON FORMAT:
{
${failedSections.length > 0 ? `  "sections": {\n    "${failedSections[0]}": "https://upload.wikimedia.org/..."\n  }${failedDishes.length > 0 ? ',' : ''}` : ''}
${failedDishes.length > 0 ? `  "dishes": {\n    "${failedDishes[0]}": "https://upload.wikimedia.org/..."\n  }` : ''}
}`;

    try {
      await navigator.clipboard.writeText(fixPrompt);
      setCopiedFixPrompt(true);
      setTimeout(() => setCopiedFixPrompt(false), 2500);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleVerifyAndImport = async () => {
    if (!parsedPreview || 'error' in parsedPreview) {
      setErrorMsg(parsedPreview?.error ?? 'Paste valid JSON first.');
      return;
    }
    if (parsedPreview.sectionCount === 0 && parsedPreview.matchedDishCount === 0) {
      setErrorMsg('No section or dish names matched your menu. Check the names in JSON.');
      return;
    }

    setVerifying(true);
    setErrorMsg(null);
    setFailedEntries([]);

    // Verify all unique URLs in parallel in the browser
    const uniqueUrls = Array.from(
      new Set([
        ...Object.values(parsedPreview.matchedSections),
        ...parsedPreview.matchedDishNames.map((d) => d.url),
      ])
    );

    const urlStatus = new Map<string, boolean>();
    await Promise.all(
      uniqueUrls.map(async (url) => {
        const ok = await verifyImageUrlInBrowser(url);
        urlStatus.set(url, ok);
      })
    );

    const workingSections: Record<string, string> = {};
    const brokenList: FailedImageEntry[] = [];

    for (const [key, url] of Object.entries(parsedPreview.matchedSections)) {
      if (urlStatus.get(url)) {
        workingSections[key] = url;
      } else {
        brokenList.push({
          kind: 'section',
          name: parsedPreview.matchedSectionLabels[key] || key,
          url,
        });
      }
    }

    const workingDishUrls = new Map<string, string>();
    for (const d of parsedPreview.matchedDishNames) {
      if (urlStatus.get(d.url)) {
        workingDishUrls.set(normalizeMatchKey(d.name), d.url);
      } else {
        brokenList.push({ kind: 'dish', name: d.name, url: d.url });
      }
    }

    setVerifying(false);

    const workingSectionCount = Object.keys(workingSections).length;
    const workingDishCount = workingDishUrls.size;

    if (workingSectionCount === 0 && workingDishCount === 0) {
      setFailedEntries(brokenList);
      setErrorMsg(
        `All ${brokenList.length} image URLs failed to load or blocked hotlinking. Use "Copy Fix Prompt" below to replace them automatically.`
      );
      return;
    }

    const nextSectionImages: Record<string, string> = {
      ...(business.sectionImages ?? {}),
      ...workingSections,
    };

    const updatedPackages = business.packages.map((pkg) => ({
      ...pkg,
      slots: pkg.slots.map((slot) => {
        const matched = workingSections[slot.categoryId];
        return matched ? { ...slot, imageUrl: matched } : slot;
      }),
    }));

    const updatedDishes =
      workingDishCount > 0
        ? business.dishes.map((d) => {
            const url = workingDishUrls.get(normalizeMatchKey(d.name));
            return url ? { ...d, imageUrl: url } : d;
          })
        : undefined;

    const updatedBulkItems =
      workingDishCount > 0 && business.bulkItems
        ? business.bulkItems.map((b) => {
            const url = workingDishUrls.get(normalizeMatchKey(b.name));
            return url ? { ...b, imageUrl: url } : b;
          })
        : undefined;

    const parts: string[] = [];
    if (workingSectionCount > 0) parts.push(`${workingSectionCount} section images`);
    if (workingDishCount > 0) parts.push(`${workingDishCount} dish images`);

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

    if (brokenList.length > 0) {
      // Keep modal open with ONLY the broken items ready for 1-click Fix Prompt!
      setFailedEntries(brokenList);
      setJsonInput('');
      setErrorMsg(
        `Attached ${parts.join(' & ')}! ${brokenList.length} broken URL(s) were skipped — click "Copy Fix Prompt" below to get working links for those.`
      );
      return;
    }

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
                Copy prompt → paste JSON → auto-verifies every image &amp; skips broken links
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

            <pre className="max-h-[140px] overflow-y-auto rounded-[10px] border border-[#e5e5ea] bg-white p-3 text-[11.5px] leading-[1.45] text-[#424245] whitespace-pre-wrap font-mono">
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
              rows={6}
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

            {failedEntries.length > 0 && (
              <div className="rounded-[12px] border border-[#f59e0b]/40 bg-[#fffbeb] p-3.5 space-y-2.5">
                <div className="flex items-start gap-2 text-[#92400e]">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[12.5px] font-semibold">
                      Broken / Hotlink-Blocked URLs ({failedEntries.length})
                    </p>
                    <p className="mt-0.5 text-[11.5px] leading-[1.4]">
                      {failedEntries.map((f) => f.name).join(', ')}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCopyFixPrompt}
                  className="inline-flex h-[34px] items-center gap-1.5 rounded-[8px] bg-[#d97706] px-3.5 text-[12px] font-semibold text-white hover:bg-[#b45309] cursor-pointer"
                >
                  {copiedFixPrompt ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Fix Prompt Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copy Fix Prompt for {failedEntries.length} Broken Item(s)</span>
                    </>
                  )}
                </button>
              </div>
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
            Close
          </button>
          <button
            type="button"
            onClick={() => void handleVerifyAndImport()}
            disabled={!jsonInput.trim() || verifying}
            className="inline-flex h-[38px] items-center gap-1.5 rounded-[10px] bg-[#167c3b] px-4 text-[13px] font-semibold text-white hover:bg-[#126630] disabled:opacity-45 cursor-pointer"
          >
            {verifying ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                <span>Verifying &amp; Attaching...</span>
              </>
            ) : (
              <>
                <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Verify &amp; Attach Images</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
