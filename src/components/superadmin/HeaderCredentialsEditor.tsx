import {
  Award,
  ExternalLink,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { normalizeHeaderButtonUrl } from '../../lib/catererStore';
import type { HeaderCredential, HeaderCredentialKind } from '../../types/menuslip';

const MAX_CREDENTIALS = 8;

const CREDENTIAL_PRESETS: Array<{
  label: string;
  kind: HeaderCredentialKind;
  numberPlaceholder: string;
  issuerPlaceholder: string;
}> = [
  {
    label: 'FSSAI',
    kind: 'license',
    numberPlaceholder: 'e.g. 11223344556677',
    issuerPlaceholder: 'e.g. Valid till Dec 2027',
  },
  {
    label: 'GST',
    kind: 'license',
    numberPlaceholder: 'e.g. 29ABCDE1234F1Z5',
    issuerPlaceholder: 'e.g. Registered business',
  },
  {
    label: 'Trade Licence',
    kind: 'license',
    numberPlaceholder: 'Licence number',
    issuerPlaceholder: 'e.g. Municipal Corporation',
  },
  {
    label: 'ISO 22000',
    kind: 'certificate',
    numberPlaceholder: 'Certificate no. (optional)',
    issuerPlaceholder: 'e.g. Food safety certified',
  },
  {
    label: 'Halal Certified',
    kind: 'certificate',
    numberPlaceholder: 'Certificate no. (optional)',
    issuerPlaceholder: 'e.g. Valid till 2027',
  },
  {
    label: 'Hygiene Rating',
    kind: 'certificate',
    numberPlaceholder: 'e.g. 5 / 5',
    issuerPlaceholder: 'e.g. FSSAI Hygiene Rating',
  },
];

interface HeaderCredentialsEditorProps {
  tagline?: string;
  onChangeTagline?: (next: string) => void;
  credentials?: HeaderCredential[];
  onChange: (next: HeaderCredential[]) => void;
}

export function HeaderCredentialsEditor({
  tagline = '',
  onChangeTagline,
  credentials = [],
  onChange,
}: HeaderCredentialsEditorProps) {
  const canAdd = credentials.length < MAX_CREDENTIALS;

  const addCredential = (label: string, kind: HeaderCredentialKind) => {
    if (!canAdd) return;
    const id = `cr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    onChange([...credentials, { id, kind, label, number: '', issuer: '', url: '' }]);
  };

  const updateCredential = (id: string, patch: Partial<HeaderCredential>) => {
    onChange(
      credentials.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  };

  const removeCredential = (id: string) => {
    onChange(credentials.filter((item) => item.id !== id));
  };

  const previewSummary = credentials
    .map((c) => c.label.trim())
    .filter(Boolean)
    .slice(0, 3)
    .join(' · ');

  return (
    <div className="space-y-3 border-t border-[#ececef] pt-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[13.5px] font-semibold text-[#1d1d1f]">
            Licenses &amp; Certificates
          </p>
          <p className="mt-0.5 text-[11.5px] text-[#6e6e73]">
            Add FSSAI, GST, ISO, or Halal details. To keep the header clean, your slip shows one quiet line and opens full numbers &amp; documents when tapped.
          </p>
        </div>
        <span className="shrink-0 text-[11.5px] font-medium text-[#6e6e73] tabular-nums">
          {credentials.length}/{MAX_CREDENTIALS}
        </span>
      </div>

      {/* Header tagline shown right below business name */}
      {onChangeTagline && (
        <div>
          <label
            htmlFor="hc-header-tagline"
            className="block text-[12px] font-medium text-[#555559]"
          >
            Header Tagline (optional · shown under business name)
          </label>
          <input
            id="hc-header-tagline"
            type="text"
            maxLength={100}
            placeholder="e.g. Pure Veg wedding & corporate caterers since 2008"
            value={tagline}
            onChange={(e) => onChangeTagline(e.target.value)}
            className="mt-1 h-[36px] w-full rounded-[8px] border border-[#d2d2d7] bg-white px-2.5 text-[12.5px] text-[#1d1d1f]"
          />
          <p className="mt-1 text-[11px] text-[#6e6e73]">
            Appears neatly inside the Details sheet (keeps your top bar uncluttered).
          </p>
        </div>
      )}

      {/* Existing credentials */}
      {credentials.length > 0 && (
        <div className="space-y-2.5">
          {credentials.map((item) => {
            const urlTrimmed = (item.url ?? '').trim();
            const isUrlInvalid =
              urlTrimmed.length > 0 && !normalizeHeaderButtonUrl(urlTrimmed);
            const preset = CREDENTIAL_PRESETS.find(
              (p) => p.label.toLowerCase() === item.label.trim().toLowerCase()
            );

            return (
              <div
                key={item.id}
                className="rounded-[12px] border border-[#e5e5ea] bg-[#fafafc] p-3 space-y-2"
              >
                <div className="flex items-center gap-2">
                  <select
                    aria-label="Entry type"
                    value={item.kind}
                    onChange={(e) =>
                      updateCredential(item.id, {
                        kind: e.target.value as HeaderCredentialKind,
                      })
                    }
                    className="h-[36px] shrink-0 rounded-[8px] border border-[#d2d2d7] bg-white px-2 text-[12.5px] text-[#1d1d1f]"
                  >
                    <option value="license">License</option>
                    <option value="certificate">Certificate</option>
                  </select>

                  <input
                    type="text"
                    maxLength={36}
                    aria-label="License or certificate name"
                    placeholder="Name (e.g. FSSAI)"
                    value={item.label}
                    onChange={(e) =>
                      updateCredential(item.id, { label: e.target.value })
                    }
                    className="h-[36px] min-w-0 flex-1 rounded-[8px] border border-[#d2d2d7] bg-white px-2.5 text-[13px] text-[#1d1d1f]"
                  />

                  <button
                    type="button"
                    onClick={() => removeCredential(item.id)}
                    aria-label={`Remove ${item.label || 'entry'}`}
                    className="flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-[8px] border border-[#e5e5ea] bg-white text-[#6e6e73] hover:border-[#f5c2c0] hover:bg-[#fef3f2] hover:text-[#b42318] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    maxLength={48}
                    aria-label="Number or ID"
                    placeholder={preset?.numberPlaceholder ?? 'Number / ID (optional)'}
                    value={item.number ?? ''}
                    onChange={(e) =>
                      updateCredential(item.id, { number: e.target.value })
                    }
                    className="h-[36px] w-full rounded-[8px] border border-[#d2d2d7] bg-white px-2.5 text-[12.5px] text-[#1d1d1f] font-mono tabular-nums"
                  />
                  <input
                    type="text"
                    maxLength={60}
                    aria-label="Issuer or validity"
                    placeholder={preset?.issuerPlaceholder ?? 'Issuer / valid till (optional)'}
                    value={item.issuer ?? ''}
                    onChange={(e) =>
                      updateCredential(item.id, { issuer: e.target.value })
                    }
                    className="h-[36px] w-full rounded-[8px] border border-[#d2d2d7] bg-white px-2.5 text-[12.5px] text-[#1d1d1f]"
                  />
                </div>

                <div>
                  <div className="relative">
                    <ExternalLink
                      className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#86868b]"
                      aria-hidden="true"
                    />
                    <input
                      type="url"
                      inputMode="url"
                      maxLength={500}
                      aria-label="Certificate or verification link"
                      placeholder="Optional PDF / photo / verification link (https://...)"
                      value={item.url ?? ''}
                      onChange={(e) =>
                        updateCredential(item.id, { url: e.target.value })
                      }
                      onBlur={() => {
                        const raw = item.url ?? '';
                        const normalized = normalizeHeaderButtonUrl(raw);
                        if (normalized && normalized !== raw) {
                          updateCredential(item.id, { url: normalized });
                        }
                      }}
                      className={`h-[36px] w-full rounded-[8px] border bg-white pl-8 pr-2.5 text-[12.5px] text-[#1d1d1f] ${
                        isUrlInvalid ? 'border-[#b42318]' : 'border-[#d2d2d7]'
                      }`}
                    />
                  </div>
                  {isUrlInvalid && (
                    <p className="mt-1 text-[11px] text-[#b42318]">
                      Enter a valid link (for example https://drive.google.com/...).
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Quick-add preset buttons */}
      {canAdd && (
        <div className="flex flex-wrap items-center gap-1.5">
          {CREDENTIAL_PRESETS.filter(
            (p) =>
              !credentials.some(
                (c) => c.label.trim().toLowerCase() === p.label.toLowerCase()
              )
          ).map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => addCredential(preset.label, preset.kind)}
              className="inline-flex h-[32px] items-center gap-1.5 rounded-full border border-[#d2d2d7] bg-white px-3 text-[12px] font-medium text-[#1d1d1f] hover:border-[#0071e3]/50 hover:bg-[#f5f9ff] hover:text-[#0071e3] cursor-pointer"
            >
              {preset.kind === 'license' ? (
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <Award className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>+ {preset.label}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => addCredential('', 'certificate')}
            className="inline-flex h-[32px] items-center gap-1 rounded-full border border-dashed border-[#0071e3]/50 bg-[#f5f9ff] px-3 text-[12px] font-medium text-[#0071e3] hover:bg-[#eaf3ff] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Custom</span>
          </button>
        </div>
      )}

      {previewSummary && (
        <p className="text-[11.5px] text-[#6e6e73]">
          Shown cleanly on header as:{' '}
          <span className="font-medium text-[#1d1d1f]">
            {previewSummary}
            {credentials.filter((c) => c.label.trim()).length > 3
              ? ` +${credentials.filter((c) => c.label.trim()).length - 3}`
              : ''}
          </span>{' '}
          — tap opens full numbers &amp; links.
        </p>
      )}
    </div>
  );
}
