import { useMemo, useState } from 'react';
import { Check, Copy, FileJson, X } from 'lucide-react';
import {
  applyBusinessPatch,
  buildBusinessPatchPrompt,
} from '../../lib/businessPatch';
import type { CatererBusiness } from '../../types/menuslip';

interface BusinessPatchModalProps {
  open: boolean;
  business: CatererBusiness;
  onApply: (updated: CatererBusiness, summary: string[]) => void;
  onClose: () => void;
}

export function BusinessPatchModal({
  open,
  business,
  onApply,
  onClose,
}: BusinessPatchModalProps) {
  const [jsonText, setJsonText] = useState('');
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const preview = useMemo(() => {
    if (!jsonText.trim()) return null;
    return applyBusinessPatch(business, jsonText);
  }, [business, jsonText]);

  if (!open) return null;

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(buildBusinessPatchPrompt(business));
      setCopiedPrompt(true);
      window.setTimeout(() => setCopiedPrompt(false), 2000);
    } catch {
      // Ignore clipboard errors
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!preview || !preview.ok) return;
    onApply(preview.updated, preview.summary);
    setJsonText('');
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Partial Update JSON"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[560px] rounded-[18px] border border-[#e0e0e0] bg-white p-5 text-[#1d1d1f] max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FileJson className="h-5 w-5 text-[#0066cc]" aria-hidden="true" />
            <h2 className="sa-display text-[18px] font-semibold">
              Update JSON (Partial Patch)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close update JSON modal"
            className="sa-press flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-full bg-[#f5f5f7] text-[#1d1d1f] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-3 rounded-[12px] border border-[#e5e5ea] bg-[#f5f5f7] p-3.5 space-y-2">
          <p className="text-[12.5px] leading-[1.45] text-[#555559]">
            Paste a partial JSON with <strong>only the changes</strong> (e.g. new dishes, updated package rates, add-ons). Existing gallery, theme, images &amp; untouched items stay 100% safe.
          </p>
          <button
            type="button"
            onClick={() => void handleCopyPrompt()}
            className="sa-press inline-flex h-[34px] items-center gap-1.5 rounded-full bg-[#1d1d1f] px-4 text-[12px] font-medium text-white hover:bg-[#333336] whitespace-nowrap cursor-pointer"
          >
            {copiedPrompt ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#6ee7b7]" aria-hidden="true" />
                <span>Update Prompt Copied!</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copy Partial Update AI Prompt</span>
              </>
            )}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-3.5 space-y-3">
          <textarea
            rows={10}
            value={jsonText}
            onChange={(e) => setJsonText(e.target.value)}
            placeholder={`{\n  "dishes": [\n    { "categoryId": "starters-1", "name": "New Paneer Tikka", "diet": "veg", "jainAvailable": false }\n  ]\n}`}
            aria-label="Partial Update JSON"
            spellCheck={false}
            className="w-full rounded-[12px] border border-[#d2d2d7] bg-[#fafafc] p-3 font-mono text-[12px] leading-[1.45] text-[#1d1d1f] placeholder:text-[#86868b]"
          />

          {preview && !preview.ok && (
            <p role="alert" className="text-[12.5px] font-medium text-[#d70015]">
              {preview.error}
            </p>
          )}

          {preview && preview.ok && (
            <div className="rounded-[10px] border border-[#167c3b]/30 bg-[#e8f7ee] p-3 text-[12.5px] text-[#167c3b] space-y-1">
              <p className="font-semibold">Ready to apply without disturbing existing data:</p>
              <ul className="list-disc pl-4 space-y-0.5">
                {preview.summary.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="h-[38px] rounded-full px-4 text-[14px] text-[#7a7a7a] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!preview || !preview.ok}
              className="sa-press inline-flex h-[38px] items-center justify-center rounded-full bg-[#0066cc] px-5 text-[14px] font-medium text-white cursor-pointer disabled:opacity-50"
            >
              Apply Update
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
