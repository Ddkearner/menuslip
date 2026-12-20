import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  FileText,
  Upload,
  X,
} from 'lucide-react';
import {
  buildDishOnlyAiPrompt,
  createMissingSlotsForCategories,
  formatBytesCompact,
  getBusinessCategorySummaries,
  MAX_DISHES,
  MAX_DOC_BYTES_WARN,
  parseDishBatch,
  SAMPLE_DISH_JSON,
  SAMPLE_DISH_LIST,
  type DishImportMode,
} from '../../lib/dishImport';
import type { CatererBusiness } from '../../types/menuslip';

interface DishImporterModalProps {
  open: boolean;
  business: CatererBusiness;
  defaultCategoryId?: string;
  onClose: () => void;
  onApply: (nextBusiness: CatererBusiness, summary: string) => void;
}

export function DishImporterModal({
  open,
  business,
  defaultCategoryId,
  onClose,
  onApply,
}: DishImporterModalProps) {
  const categories = useMemo(
    () => getBusinessCategorySummaries(business),
    [business]
  );

  const [rawText, setRawText] = useState('');
  const [mode, setMode] = useState<DishImportMode>('merge');
  const [fallbackCategory, setFallbackCategory] = useState(
    defaultCategoryId || categories[0]?.id || 'starters'
  );
  const [autoCreateSlots, setAutoCreateSlots] = useState(true);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setFallbackCategory(defaultCategoryId || categories[0]?.id || 'starters');
    setFileError(null);
    setCopiedPrompt(false);
  }, [open, defaultCategoryId, categories]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const result = useMemo(
    () =>
      parseDishBatch(rawText, business, {
        defaultCategoryId: fallbackCategory,
        mode,
        forcePureVeg: business.isPureVeg,
      }),
    [rawText, business, fallbackCategory, mode]
  );

  if (!open) return null;

  const handleCopyPrompt = async () => {
    const prompt = buildDishOnlyAiPrompt(business);
    try {
      await navigator.clipboard.writeText(prompt);
      setCopiedPrompt(true);
      window.setTimeout(() => setCopiedPrompt(false), 2000);
    } catch {
      setFileError('Could not copy to clipboard automatically. Please try again.');
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      setFileError('File is larger than 3 MB. Split it into smaller batches.');
      return;
    }
    try {
      const text = await file.text();
      setRawText(text);
      setFileError(null);
    } catch {
      setFileError('Could not read the selected file.');
    }
  };

  const canApply =
    result.parsedCount > 0 &&
    !result.error &&
    !result.exceedsByteLimit &&
    (result.addedCount > 0 || result.updatedCount > 0 || mode === 'replace');

  const handleApply = () => {
    if (!canApply) return;
    let nextBiz: CatererBusiness = {
      ...business,
      dishes: result.nextDishes,
    };
    if (
      autoCreateSlots &&
      result.unknownCategoryIds.length > 0 &&
      nextBiz.packages.length > 0
    ) {
      nextBiz = createMissingSlotsForCategories(nextBiz, result.unknownCategoryIds);
    }

    const parts: string[] = [];
    if (mode === 'replace') {
      parts.push(`Replaced with ${result.nextDishes.length} dishes`);
    } else {
      if (result.addedCount > 0) parts.push(`+${result.addedCount} added`);
      if (result.updatedCount > 0) parts.push(`${result.updatedCount} updated`);
      if (result.skippedDuplicates > 0) {
        parts.push(`${result.skippedDuplicates} unchanged`);
      }
    }
    if (autoCreateSlots && result.unknownCategoryIds.length > 0 && nextBiz.packages.length > 0) {
      parts.push(`${result.unknownCategoryIds.length} new section${result.unknownCategoryIds.length === 1 ? '' : 's'} added`);
    }

    onApply(nextBiz, parts.join(' · ') || 'Dishes updated');
    setRawText('');
    onClose();
  };

  const formatLabel =
    result.format === 'json'
      ? 'JSON'
      : result.format === 'csv'
        ? 'CSV'
        : 'List';

  const currentBytesPct = Math.min(
    100,
    Math.round((result.estimatedBytes / MAX_DOC_BYTES_WARN) * 100)
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="dish-importer-title"
      onClick={onClose}
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-[740px] flex-col overflow-hidden rounded-t-[20px] sm:rounded-[20px] bg-white shadow-2xl"
      >
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[#e5e5ea] px-5 py-4">
          <div className="min-w-0">
            <h2
              id="dish-importer-title"
              className="text-[18px] font-semibold tracking-[-0.015em] text-[#1d1d1f]"
            >
              Dish Importer
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[#6e6e73]">
              Import up to {MAX_DISHES.toLocaleString()} dishes in safe batches via JSON, CSV, or a plain list.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dish importer"
            className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full bg-[#f2f2f7] text-[#424245] hover:bg-[#e5e5ea] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* Quick Helper Bar */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyPrompt()}
              className="inline-flex h-[36px] items-center gap-1.5 rounded-full bg-[#1d1d1f] px-3.5 text-[12.5px] font-medium text-white hover:bg-[#333336] cursor-pointer"
            >
              {copiedPrompt ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Prompt Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copy Dish AI Prompt</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex h-[36px] items-center gap-1.5 rounded-full border border-[#d2d2d7] bg-white px-3.5 text-[12.5px] font-medium text-[#1d1d1f] hover:bg-[#f5f5f7] cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Upload File</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,.csv,.tsv,.txt,text/plain,application/json,text/csv"
              className="hidden"
              onChange={(e) => void handleFileChange(e)}
            />

            <button
              type="button"
              onClick={() => setRawText(SAMPLE_DISH_JSON)}
              className="inline-flex h-[36px] items-center gap-1.5 rounded-full border border-[#d2d2d7] bg-white px-3 text-[12px] text-[#424245] hover:bg-[#f5f5f7] cursor-pointer"
            >
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sample JSON</span>
            </button>

            <button
              type="button"
              onClick={() => setRawText(SAMPLE_DISH_LIST)}
              className="inline-flex h-[36px] items-center gap-1.5 rounded-full border border-[#d2d2d7] bg-white px-3 text-[12px] text-[#424245] hover:bg-[#f5f5f7] cursor-pointer"
            >
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sample List</span>
            </button>
          </div>

          {/* Mode + Default Category */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <span className="block text-[12px] font-medium text-[#424245] mb-1">
                Import Mode
              </span>
              <div className="grid grid-cols-2 rounded-[10px] border border-[#d2d2d7] bg-[#f5f5f7] p-0.5">
                <button
                  type="button"
                  onClick={() => setMode('merge')}
                  className={`h-[34px] rounded-[8px] text-[12.5px] font-medium cursor-pointer transition-colors ${
                    mode === 'merge'
                      ? 'bg-white text-[#1d1d1f] shadow-xs'
                      : 'text-[#6e6e73] hover:text-[#1d1d1f]'
                  }`}
                >
                  Merge & Add
                </button>
                <button
                  type="button"
                  onClick={() => setMode('replace')}
                  className={`h-[34px] rounded-[8px] text-[12.5px] font-medium cursor-pointer transition-colors ${
                    mode === 'replace'
                      ? 'bg-white text-[#b42318] shadow-xs'
                      : 'text-[#6e6e73] hover:text-[#1d1d1f]'
                  }`}
                >
                  Replace All
                </button>
              </div>
              <p className="mt-1 text-[11.5px] text-[#6e6e73]">
                {mode === 'merge'
                  ? 'Keeps existing dishes, updates matches, adds new ones.'
                  : `Replaces all ${business.dishes.length} existing dishes with this batch.`}
              </p>
            </div>

            <div>
              <label
                htmlFor="dish-import-default-cat"
                className="block text-[12px] font-medium text-[#424245] mb-1"
              >
                Default Section (when omitted)
              </label>
              <select
                id="dish-import-default-cat"
                value={fallbackCategory}
                onChange={(e) => setFallbackCategory(e.target.value)}
                className="h-[38px] w-full rounded-[10px] border border-[#d2d2d7] bg-white px-2.5 text-[13px] text-[#1d1d1f]"
              >
                {categories.length > 0 ? (
                  categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.label} ({cat.id})
                    </option>
                  ))
                ) : (
                  <option value="starters">Starters (starters)</option>
                )}
              </select>
              <p className="mt-1 text-[11.5px] text-[#6e6e73]">
                For large menus, ask AI for 150–200 dishes per reply and merge each batch here.
              </p>
            </div>
          </div>

          {/* Paste Input */}
          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <label
                htmlFor="dish-import-textarea"
                className="text-[12px] font-medium text-[#424245]"
              >
                Paste JSON array, CSV, or plain dish list
              </label>
              {rawText.trim() && (
                <span className="text-[11.5px] font-medium text-[#0066cc]">
                  Detected: {formatLabel}
                </span>
              )}
            </div>
            <textarea
              id="dish-import-textarea"
              rows={8}
              value={rawText}
              onChange={(e) => {
                setRawText(e.target.value);
                if (fileError) setFileError(null);
              }}
              placeholder={
                'Paste JSON [{ "categoryId": "starters", "name": "Paneer Tikka", "diet": "veg" }]\nOR plain list:\n# starters\nPaneer Tikka | veg | jain'
              }
              className="w-full rounded-[12px] border border-[#d2d2d7] bg-[#fafafc] px-3.5 py-2.5 font-mono text-[12.5px] leading-[1.45] text-[#1d1d1f] focus:border-[#0071e3] focus:bg-white focus:outline-none"
            />
          </div>

          {/* File / Parse Error */}
          {(fileError || result.error) && (
            <div className="flex items-start gap-2 rounded-[10px] border border-[#f5c2c0] bg-[#fef3f2] px-3 py-2.5 text-[12.5px] text-[#b42318]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{fileError || result.error}</span>
            </div>
          )}

          {/* Live Summary & Size Meter */}
          <div className="rounded-[12px] border border-[#e5e5ea] bg-[#fafafc] p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px] tabular-nums">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[#1d1d1f]">
                {rawText.trim() && !result.error ? (
                  <>
                    <span className="font-semibold text-[#167c3b]">
                      +{result.addedCount} new
                    </span>
                    {mode === 'merge' && (
                      <>
                        <span className="text-[#0066cc] font-medium">
                          {result.updatedCount} updated
                        </span>
                        <span className="text-[#6e6e73]">
                          {result.skippedDuplicates} unchanged
                        </span>
                      </>
                    )}
                    {mode === 'replace' && result.skippedDuplicates > 0 && (
                      <span className="text-[#6e6e73]">
                        {result.skippedDuplicates} dupes removed
                      </span>
                    )}
                  </>
                ) : (
                  <span className="text-[#6e6e73]">
                    Current menu: {business.dishes.length.toLocaleString()} dishes
                  </span>
                )}
              </div>

              <span
                className={`font-medium ${
                  result.exceedsByteLimit ? 'text-[#b42318]' : 'text-[#424245]'
                }`}
              >
                {result.nextDishes.length.toLocaleString()} / {MAX_DISHES.toLocaleString()} dishes · ~
                {formatBytesCompact(result.estimatedBytes)} of 920 KB
              </span>
            </div>

            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#e5e5ea]">
              <div
                className={`h-full transition-all ${
                  result.exceedsByteLimit
                    ? 'bg-[#b42318]'
                    : currentBytesPct > 80
                      ? 'bg-[#b54708]'
                      : 'bg-[#0071e3]'
                }`}
                style={{ width: `${currentBytesPct}%` }}
              />
            </div>
          </div>

          {/* Warnings */}
          {result.warnings.length > 0 && (
            <div className="space-y-2 rounded-[10px] border border-[#f5d0a9] bg-[#fff8eb] px-3 py-2.5 text-[12.5px] text-[#8a4b00]">
              {result.warnings.map((w) => (
                <p key={w}>{w}</p>
              ))}
              {result.unknownCategoryIds.length > 0 && business.packages.length > 0 && (
                <label className="mt-1 flex items-center gap-2 font-medium text-[#1d1d1f] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoCreateSlots}
                    onChange={(e) => setAutoCreateSlots(e.target.checked)}
                    className="h-4 w-4 accent-[#0066cc]"
                  />
                  <span>
                    Auto-add missing menu sections ({result.unknownCategoryIds.length}) to packages
                  </span>
                </label>
              )}
            </div>
          )}

          {/* Sample Preview Rows */}
          {result.previewDishes.length > 0 && !result.error && (
            <div className="overflow-hidden rounded-[12px] border border-[#e5e5ea]">
              <div className="flex items-center justify-between border-b border-[#e5e5ea] bg-[#f5f5f7] px-3 py-2 text-[11.5px] font-semibold text-[#424245]">
                <span>Preview (first {result.previewDishes.length} of {result.parsedCount})</span>
                <span>Section · Diet</span>
              </div>
              <ul className="divide-y divide-[#f0f0f0] bg-white max-h-[200px] overflow-y-auto">
                {result.previewDishes.map((dish, idx) => (
                  <li
                    key={`${dish.id}-${idx}`}
                    className="flex items-center justify-between gap-3 px-3 py-2 text-[12.5px]"
                  >
                    <div className="min-w-0 flex-1">
                      <span className="font-medium text-[#1d1d1f]">{dish.name}</span>
                      {dish.note && (
                        <span className="ml-1.5 text-[11.5px] text-[#6e6e73]">
                          · {dish.note}
                        </span>
                      )}
                    </div>
                    <span className="shrink-0 text-[11.5px] text-[#6e6e73] whitespace-nowrap">
                      {dish.categoryId} · {dish.diet}
                      {dish.jainAvailable ? ' · Jain' : ''}
                      {dish.premiumUpgradePerGuest ? ` · +₹${dish.premiumUpgradePerGuest}` : ''}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-[#e5e5ea] bg-[#fafafc] px-5 py-3.5">
          <span className="hidden sm:inline text-[12px] text-[#6e6e73]">
            Remember to press Save after importing dishes.
          </span>
          <div className="flex w-full sm:w-auto items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-[40px] rounded-full border border-[#d2d2d7] bg-white px-4 text-[13px] font-medium text-[#1d1d1f] hover:bg-[#f2f2f7] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!canApply}
              onClick={handleApply}
              className="h-[40px] rounded-full bg-[#0071e3] px-5 text-[13px] font-semibold text-white hover:bg-[#0077ed] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              {mode === 'replace'
                ? `Replace with ${result.nextDishes.length.toLocaleString()} Dishes`
                : result.addedCount + result.updatedCount > 0
                  ? `Apply ${result.addedCount + result.updatedCount} Changes`
                  : 'Import Dishes'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
