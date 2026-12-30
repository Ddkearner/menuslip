import { useMemo, useState } from 'react';
import { AlertTriangle, Check, Copy, Loader2, Sparkles, Upload, X } from 'lucide-react';
import type { BulkCatalogItem, CatererBusiness } from '../../types/menuslip';

interface TentCatalogImporterModalProps {
  open: boolean;
  business: CatererBusiness;
  onApply: (
    patch: {
      bulkItems: BulkCatalogItem[];
      sectionImages: Record<string, string>;
      enableDishImages: boolean;
      catalogType: 'bulk';
      businessType: 'tent-decor';
    },
    summary: string
  ) => void;
  onClose: () => void;
}

interface FailedUrlEntry {
  kind: 'section' | 'item';
  name: string;
  url: string;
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

export function TentCatalogImporterModal({
  open,
  business,
  onApply,
  onClose,
}: TentCatalogImporterModalProps) {
  const [categoriesHint, setCategoriesHint] = useState(
    'Wedding Mandap, Stage & Backdrop, Entry Gate & Passage, Lighting & Chandeliers, Seating & Lounge, Haldi & Mehendi Decor, Tent & Pandal'
  );
  const [replaceExisting, setReplaceExisting] = useState(false);
  const [jsonInput, setJsonInput] = useState('');
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [copiedFixPrompt, setCopiedFixPrompt] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [failedEntries, setFailedEntries] = useState<FailedUrlEntry[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const aiPromptText = useMemo(() => {
    const cats = categoriesHint
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    return `Build a Tent & Event Decoration catalog with real design names and direct working image URLs for "${business.brandName || 'Event Decor'}" (${business.city || 'India'}).

CATEGORIES TO COVER:
${cats.map((c, i) => `${i + 1}. ${c}`).join('\n')}

IMAGE RULES (CRITICAL):
- Search Google / the web for direct, high-resolution, publicly accessible event/tent/mandap/decor image URLs.
- Prefer hotlink-friendly CDNs (Wikimedia Commons upload.wikimedia.org, Unsplash images.unsplash.com, Pexels images.pexels.com, Pixabay). Avoid blogs/Pinterest/Instagram that block hotlinking.
- Return ONLY valid JSON — no prose, no markdown explanation.

EXACT JSON FORMAT:
{
  "sections": {
    "${cats[0] || 'Wedding Mandap'}": "https://images.unsplash.com/..."
  },
  "items": [
    {
      "category": "${cats[0] || 'Wedding Mandap'}",
      "name": "Royal Floral & Drape Mandap",
      "unitLabel": "setup",
      "rate": 45000,
      "note": "4-pillar floral mandap with stage carpet & warm chandeliers",
      "imageUrl": "https://images.unsplash.com/..."
    }
  ]
}

Generate 3 to 5 popular Indian wedding/event designs per category. If pricing varies, set "rate": 0 and "priceLabel": "On Request".`;
  }, [categoriesHint, business.brandName, business.city]);

  const parsedPreview = useMemo(() => {
    const raw = extractJsonText(jsonInput);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return { error: 'JSON must be an object with "sections" and/or "items".' };
      }
      const obj = parsed as Record<string, unknown>;
      const rawSections =
        obj.sections && typeof obj.sections === 'object' && !Array.isArray(obj.sections)
          ? (obj.sections as Record<string, unknown>)
          : {};
      const rawItems = Array.isArray(obj.items) ? obj.items : [];

      const sectionCount = Object.entries(rawSections).filter(
        ([k, v]) => k.trim().length > 0 && isValidHttpUrl(v)
      ).length;

      const validItems = rawItems.filter(
        (it): it is Record<string, unknown> =>
          Boolean(it) &&
          typeof it === 'object' &&
          typeof (it as Record<string, unknown>).name === 'string' &&
          ((it as Record<string, unknown>).name as string).trim().length > 0
      );

      return {
        rawSections,
        validItems,
        sectionCount,
        itemCount: validItems.length,
      };
    } catch {
      return { error: 'Invalid JSON syntax. Paste only the JSON block from AI.' };
    }
  }, [jsonInput]);

  if (!open) return null;

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(aiPromptText);
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleCopyFixPrompt = async () => {
    if (failedEntries.length === 0) return;
    const failedSections = failedEntries.filter((f) => f.kind === 'section').map((f) => f.name);
    const failedItems = failedEntries.filter((f) => f.kind === 'item').map((f) => f.name);

    const fixPrompt = `The previous image URLs for these Tent & Decoration items failed to load or blocked hotlinking.
Find NEW direct image URLs ONLY from Wikimedia Commons (upload.wikimedia.org), Unsplash (images.unsplash.com), Pexels (images.pexels.com), or Pixabay.
Reply with ONLY valid JSON:
${failedSections.length > 0 ? `\nSECTIONS:\n${failedSections.map((n, i) => `${i + 1}. ${n}`).join('\n')}` : ''}
${failedItems.length > 0 ? `\nITEMS:\n${failedItems.map((n, i) => `${i + 1}. ${n}`).join('\n')}` : ''}

{
${failedSections.length > 0 ? `  "sections": {\n    "${failedSections[0]}": "https://images.unsplash.com/..."\n  }${failedItems.length > 0 ? ',' : ''}` : ''}
${failedItems.length > 0 ? `  "items": [\n    { "name": "${failedItems[0]}", "imageUrl": "https://images.unsplash.com/..." }\n  ]` : ''}
}`;

    try {
      await navigator.clipboard.writeText(fixPrompt);
      setCopiedFixPrompt(true);
      setTimeout(() => setCopiedFixPrompt(false), 2500);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleVerifyAndImport = async () => {
    if (!parsedPreview || 'error' in parsedPreview) {
      setErrorMsg(parsedPreview?.error ?? 'Paste valid JSON first.');
      return;
    }
    if (parsedPreview.sectionCount === 0 && parsedPreview.itemCount === 0) {
      setErrorMsg('No valid sections or design items found in JSON.');
      return;
    }

    setVerifying(true);
    setErrorMsg(null);
    setFailedEntries([]);

    // Collect unique URLs to verify live in browser
    const urlsToCheck = new Set<string>();
    for (const v of Object.values(parsedPreview.rawSections)) {
      if (isValidHttpUrl(v)) urlsToCheck.add(v.trim());
    }
    for (const it of parsedPreview.validItems) {
      if (isValidHttpUrl(it.imageUrl)) urlsToCheck.add(it.imageUrl.trim());
    }

    const urlStatus = new Map<string, boolean>();
    await Promise.all(
      Array.from(urlsToCheck).map(async (url) => {
        const ok = await verifyImageUrlInBrowser(url);
        urlStatus.set(url, ok);
      })
    );

    const brokenList: FailedUrlEntry[] = [];
    const nextSectionImages: Record<string, string> = {
      ...(business.sectionImages ?? {}),
    };

    for (const [k, v] of Object.entries(parsedPreview.rawSections)) {
      const cleanKey = k.trim().slice(0, 60);
      if (!cleanKey || !isValidHttpUrl(v)) continue;
      const url = v.trim();
      if (urlStatus.get(url)) {
        nextSectionImages[cleanKey] = url;
      } else {
        brokenList.push({ kind: 'section', name: cleanKey, url });
      }
    }

    const baseItems = replaceExisting ? [] : [...(business.bulkItems ?? [])];
    const existingByName = new Map<string, number>();
    baseItems.forEach((b, idx) => {
      existingByName.set(b.name.trim().toLowerCase(), idx);
    });

    let addedOrUpdated = 0;
    const nowStamp = Date.now().toString(36);

    parsedPreview.validItems.forEach((raw, idx) => {
      const name = (raw.name as string).trim().slice(0, 100);
      const category =
        typeof raw.category === 'string' && raw.category.trim()
          ? raw.category.trim().slice(0, 60)
          : 'Decor Designs';
      const unitLabel =
        typeof raw.unitLabel === 'string' && raw.unitLabel.trim()
          ? raw.unitLabel.trim().slice(0, 24)
          : 'setup';
      const rate = Math.max(0, Math.round(Number(raw.rate) || 0));
      const priceLabel =
        typeof raw.priceLabel === 'string' ? raw.priceLabel.trim().slice(0, 40) : '';
      const note = typeof raw.note === 'string' ? raw.note.trim().slice(0, 140) : '';
      const rawImg = isValidHttpUrl(raw.imageUrl) ? raw.imageUrl.trim() : '';

      let safeImg = '';
      if (rawImg) {
        if (urlStatus.get(rawImg)) {
          safeImg = rawImg;
        } else {
          brokenList.push({ kind: 'item', name, url: rawImg });
        }
      }

      const existingIdx = existingByName.get(name.toLowerCase());
      if (existingIdx !== undefined) {
        const prevItem = baseItems[existingIdx];
        baseItems[existingIdx] = {
          ...prevItem,
          ...(safeImg ? { imageUrl: safeImg } : {}),
          ...(note ? { note } : {}),
          ...(rate > 0 ? { rate } : {}),
          ...(priceLabel ? { priceLabel } : {}),
        };
        addedOrUpdated += 1;
      } else {
        const newItem: BulkCatalogItem = {
          id: `decor-${nowStamp}-${idx}`,
          category,
          name,
          diet: 'veg',
          jainAvailable: false,
          unitLabel,
          rate,
          ...(priceLabel ? { priceLabel } : {}),
          minQty: 1,
          step: 1,
          ...(note ? { note } : {}),
          ...(safeImg ? { imageUrl: safeImg } : {}),
        };
        existingByName.set(name.toLowerCase(), baseItems.length);
        baseItems.push(newItem);
        addedOrUpdated += 1;
      }
    });

    setVerifying(false);

    onApply(
      {
        bulkItems: baseItems.slice(0, 120),
        sectionImages: nextSectionImages,
        enableDishImages: true,
        catalogType: 'bulk',
        businessType: 'tent-decor',
      },
      `Imported ${addedOrUpdated} decor designs`
    );

    if (brokenList.length > 0) {
      setFailedEntries(brokenList);
      setJsonInput('');
      setErrorMsg(
        `Imported ${addedOrUpdated} designs! ${brokenList.length} broken image URL(s) were skipped — click "Copy Fix Prompt" below to replace them.`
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
        className="flex max-h-[90vh] w-full max-w-[700px] flex-col overflow-hidden rounded-[20px] border border-black/[0.08] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#ececef] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#f0f7ff] text-[#0066cc]">
              <Sparkles className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-[16px] font-semibold text-[#1d1d1f]">
                Tent &amp; Decor AI Catalog Importer
              </h3>
              <p className="text-[12px] text-[#6e6e73]">
                Copy AI prompt → paste JSON → auto-verifies design photos &amp; imports catalog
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

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div>
            <label className="block text-[12.5px] font-semibold text-[#1d1d1f]">
              Decor Categories / Specialties (comma-separated)
            </label>
            <input
              type="text"
              value={categoriesHint}
              onChange={(e) => setCategoriesHint(e.target.value)}
              className="mt-1 h-[40px] w-full rounded-[10px] border border-[#d2d2d7] bg-white px-3 text-[13px] text-[#1d1d1f] focus:border-[#0071e3] focus:outline-none"
            />
          </div>

          <div className="rounded-[14px] border border-[#e5e5ea] bg-[#fafafc] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[13px] font-semibold text-[#1d1d1f]">
                Step 1 · Copy Tent &amp; Decor AI Prompt
              </p>
              <button
                type="button"
                onClick={handleCopyPrompt}
                className="inline-flex h-[34px] items-center gap-1.5 rounded-[9px] bg-[#0071e3] px-3.5 text-[12.5px] font-medium text-white hover:bg-[#0062c4] cursor-pointer"
              >
                {copiedPrompt ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Prompt Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy Prompt</span>
                  </>
                )}
              </button>
            </div>
            <pre className="max-h-[125px] overflow-y-auto rounded-[10px] border border-[#e5e5ea] bg-white p-3 text-[11px] leading-[1.45] text-[#424245] whitespace-pre-wrap font-mono">
              {aiPromptText}
            </pre>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="tent-json-input"
                className="text-[13px] font-semibold text-[#1d1d1f]"
              >
                Step 2 · Paste AI JSON Output
              </label>
              {parsedPreview && !('error' in parsedPreview) && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#e8f7ee] px-2.5 py-0.5 text-[11.5px] font-medium text-[#167c3b]">
                  <Check className="h-3 w-3" aria-hidden="true" />
                  {parsedPreview.sectionCount} sections · {parsedPreview.itemCount} designs ready
                </span>
              )}
            </div>
            <textarea
              id="tent-json-input"
              rows={6}
              value={jsonInput}
              onChange={(e) => {
                setJsonInput(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder={`{\n  "sections": { "Wedding Mandap": "https://..." },\n  "items": [ { "category": "Wedding Mandap", "name": "Royal Floral Mandap", "unitLabel": "setup", "rate": 45000, "imageUrl": "https://..." } ]\n}`}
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
                checked={replaceExisting}
                onChange={(e) => setReplaceExisting(e.target.checked)}
                className="h-4 w-4 accent-[#0071e3]"
              />
              <span>Replace existing catalog items (unchecked = add / merge)</span>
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
                <span>Verifying &amp; Importing...</span>
              </>
            ) : (
              <>
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Verify &amp; Import Designs</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
