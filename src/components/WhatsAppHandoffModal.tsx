import { Check, Copy, ExternalLink, X } from 'lucide-react';
import type { CatererConfig } from '../types/menuslip';

interface WhatsAppHandoffModalProps {
  open: boolean;
  config: CatererConfig;
  formattedSummary: string;
  whatsappHref: string;
  copiedState: 'none' | 'link' | 'text';
  onCopyPlainText: () => void;
  onClose: () => void;
}

export function WhatsAppHandoffModal({
  open,
  config,
  formattedSummary,
  whatsappHref,
  copiedState,
  onCopyPlainText,
  onClose,
}: WhatsAppHandoffModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Send catering slip on WhatsApp"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-[480px] flex-col rounded-t-[10px] border border-[var(--slip-border)] bg-white text-[var(--ink-primary)] sm:rounded-[10px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--slip-border)] bg-[var(--slip-highlight)] px-4 py-3.5">
          <div>
            <h2 className="text-[13px] font-semibold tracking-[0.06em] uppercase text-[var(--ink-primary)]">
              WhatsApp Enquiry Message
            </h2>
            <p className="mt-0.5 text-[12px] text-[var(--ink-secondary)]">
              To {config.brandName} ({config.displayPhone})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close WhatsApp preview"
            className="slip-tap inline-flex h-[34px] items-center gap-1 rounded-[6px] border border-[var(--slip-border)] bg-white px-2.5 text-[13px] text-[var(--ink-primary)] cursor-pointer"
          >
            <span>Close</span>
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4">
          <p className="text-[13px] text-[var(--ink-secondary)]">
            This structured message opens pre-filled in WhatsApp along with your editable slip link.
          </p>

          <pre className="mt-3 max-h-[320px] overflow-y-auto whitespace-pre-wrap break-words rounded-[6px] border border-[var(--slip-border)] bg-[var(--desk-bg)] p-3.5 font-sans text-[13px] leading-[1.45] text-[var(--ink-primary)]">
            {formattedSummary}
          </pre>

          <div className="mt-4 space-y-2">
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="slip-tap flex h-[46px] w-full items-center justify-center gap-2 rounded-[6px] bg-[var(--accent)] px-4 text-[15px] font-medium text-[var(--accent-ink)]"
            >
              <span>Open in WhatsApp</span>
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>

            <button
              type="button"
              onClick={onCopyPlainText}
              className="slip-tap flex h-[42px] w-full items-center justify-center gap-2 rounded-[6px] border border-[var(--slip-border)] bg-white px-4 text-[14px] font-medium text-[var(--ink-primary)] cursor-pointer"
            >
              {copiedState === 'text' ? (
                <>
                  <Check className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                  <span className="text-[var(--accent)]">Summary copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  <span>Copy plain text</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
