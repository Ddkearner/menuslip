import {
  ExternalLink,
  Facebook,
  FileText,
  Globe,
  Instagram,
  MapPin,
  Plus,
  Trash2,
  Youtube,
} from 'lucide-react';
import { normalizeHeaderButtonUrl } from '../../lib/catererStore';
import type { HeaderButtonIcon, HeaderCustomButton } from '../../types/menuslip';

const MAX_HEADER_BUTTONS = 4;

const ICON_OPTIONS: Array<{ id: HeaderButtonIcon; label: string }> = [
  { id: 'instagram', label: 'Instagram' },
  { id: 'map', label: 'Location' },
  { id: 'globe', label: 'Website' },
  { id: 'youtube', label: 'YouTube' },
  { id: 'facebook', label: 'Facebook' },
  { id: 'file', label: 'Brochure' },
  { id: 'link', label: 'Link' },
];

const QUICK_PRESETS: Array<{
  label: string;
  icon: HeaderButtonIcon;
  placeholder: string;
}> = [
  { label: 'Instagram', icon: 'instagram', placeholder: 'https://instagram.com/yourhandle' },
  { label: 'Location', icon: 'map', placeholder: 'https://maps.google.com/...' },
  { label: 'Website', icon: 'globe', placeholder: 'https://yourwebsite.com' },
  { label: 'YouTube', icon: 'youtube', placeholder: 'https://youtube.com/@yourchannel' },
  { label: 'Brochure', icon: 'file', placeholder: 'https://...' },
];

export function renderHeaderButtonIcon(icon?: HeaderButtonIcon, className = 'h-3.5 w-3.5 shrink-0') {
  switch (icon) {
    case 'instagram':
      return <Instagram className={className} aria-hidden="true" />;
    case 'map':
      return <MapPin className={className} aria-hidden="true" />;
    case 'globe':
      return <Globe className={className} aria-hidden="true" />;
    case 'youtube':
      return <Youtube className={className} aria-hidden="true" />;
    case 'facebook':
      return <Facebook className={className} aria-hidden="true" />;
    case 'file':
      return <FileText className={className} aria-hidden="true" />;
    default:
      return <ExternalLink className={className} aria-hidden="true" />;
  }
}

interface HeaderCustomButtonsEditorProps {
  buttons?: HeaderCustomButton[];
  onChange: (next: HeaderCustomButton[]) => void;
}

export function HeaderCustomButtonsEditor({
  buttons = [],
  onChange,
}: HeaderCustomButtonsEditorProps) {
  const canAdd = buttons.length < MAX_HEADER_BUTTONS;

  const addButton = (label: string, icon: HeaderButtonIcon) => {
    if (!canAdd) return;
    const id = `hb-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    onChange([...buttons, { id, label, url: '', icon }]);
  };

  const updateButton = (id: string, patch: Partial<HeaderCustomButton>) => {
    onChange(
      buttons.map((btn) => (btn.id === id ? { ...btn, ...patch } : btn))
    );
  };

  const removeButton = (id: string) => {
    onChange(buttons.filter((btn) => btn.id !== id));
  };

  return (
    <div className="space-y-3 border-t border-[#ececef] pt-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[13.5px] font-semibold text-[#1d1d1f]">
            Custom Header Buttons
          </p>
          <p className="mt-0.5 text-[11.5px] text-[#6e6e73]">
            Add up to {MAX_HEADER_BUTTONS} links like Instagram, Google Maps, or Website. Header automatically wraps cleanly on mobile so nothing overlaps.
          </p>
        </div>
        <span className="shrink-0 text-[11.5px] font-medium text-[#6e6e73] tabular-nums">
          {buttons.length}/{MAX_HEADER_BUTTONS}
        </span>
      </div>

      {/* Existing custom buttons */}
      {buttons.length > 0 && (
        <div className="space-y-2.5">
          {buttons.map((btn) => {
            const urlTrimmed = btn.url.trim();
            const isUrlInvalid =
              urlTrimmed.length > 0 && !normalizeHeaderButtonUrl(urlTrimmed);
            const preset = QUICK_PRESETS.find((p) => p.icon === btn.icon);
            return (
              <div
                key={btn.id}
                className="rounded-[12px] border border-[#e5e5ea] bg-[#fafafc] p-3 space-y-2"
              >
                <div className="flex items-center gap-2">
                  <select
                    aria-label="Button icon"
                    value={btn.icon ?? 'link'}
                    onChange={(e) =>
                      updateButton(btn.id, {
                        icon: e.target.value as HeaderButtonIcon,
                      })
                    }
                    className="h-[36px] shrink-0 rounded-[8px] border border-[#d2d2d7] bg-white px-2 text-[12.5px] text-[#1d1d1f]"
                  >
                    {ICON_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>

                  <input
                    type="text"
                    maxLength={24}
                    aria-label="Button label"
                    placeholder="Label (e.g. Instagram)"
                    value={btn.label}
                    onChange={(e) => updateButton(btn.id, { label: e.target.value })}
                    className="h-[36px] min-w-0 flex-1 rounded-[8px] border border-[#d2d2d7] bg-white px-2.5 text-[13px] text-[#1d1d1f]"
                  />

                  <button
                    type="button"
                    onClick={() => removeButton(btn.id)}
                    aria-label={`Remove ${btn.label || 'button'}`}
                    className="flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-[8px] border border-[#e5e5ea] bg-white text-[#6e6e73] hover:border-[#f5c2c0] hover:bg-[#fef3f2] hover:text-[#b42318] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                <div>
                  <input
                    type="url"
                    inputMode="url"
                    maxLength={500}
                    aria-label="Button link URL"
                    placeholder={preset?.placeholder ?? 'https://...'}
                    value={btn.url}
                    onChange={(e) => updateButton(btn.id, { url: e.target.value })}
                    onBlur={() => {
                      const normalized = normalizeHeaderButtonUrl(btn.url);
                      if (normalized && normalized !== btn.url) {
                        updateButton(btn.id, { url: normalized });
                      }
                    }}
                    className={`h-[36px] w-full rounded-[8px] border bg-white px-2.5 text-[12.5px] text-[#1d1d1f] ${
                      isUrlInvalid ? 'border-[#b42318]' : 'border-[#d2d2d7]'
                    }`}
                  />
                  {isUrlInvalid ? (
                    <p className="mt-1 text-[11px] text-[#b42318]">
                      Enter a valid link (for example https://instagram.com/yourpage).
                    </p>
                  ) : !urlTrimmed ? (
                    <p className="mt-1 text-[11px] text-[#6e6e73]">
                      Add a link above to show this button on your slip (remember to press Save).
                    </p>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Quick-add preset buttons */}
      {canAdd && (
        <div className="flex flex-wrap items-center gap-1.5">
          {QUICK_PRESETS.filter(
            (p) => !buttons.some((b) => b.icon === p.icon)
          ).map((preset) => (
            <button
              key={preset.icon}
              type="button"
              onClick={() => addButton(preset.label, preset.icon)}
              className="inline-flex h-[32px] items-center gap-1.5 rounded-full border border-[#d2d2d7] bg-white px-3 text-[12px] font-medium text-[#1d1d1f] hover:border-[#0071e3]/50 hover:bg-[#f5f9ff] hover:text-[#0071e3] cursor-pointer"
            >
              {renderHeaderButtonIcon(preset.icon, 'h-3.5 w-3.5 shrink-0')}
              <span>+ {preset.label}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => addButton('Link', 'link')}
            className="inline-flex h-[32px] items-center gap-1 rounded-full border border-dashed border-[#0071e3]/50 bg-[#f5f9ff] px-3 text-[12px] font-medium text-[#0071e3] hover:bg-[#eaf3ff] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Custom</span>
          </button>
        </div>
      )}
    </div>
  );
}
