import { useEffect, useState } from 'react';
import { ChevronDown, Plus, Trash2 } from 'lucide-react';
import type {
  CatererBusiness,
  PdfLetterheadConfig,
  PdfSocialPlatform,
} from '../../types/menuslip';

interface PdfLetterheadEditorProps {
  business: CatererBusiness;
  onChange: (next: CatererBusiness) => void;
  embedded?: boolean;
}

const inputCls =
  'h-[36px] w-full rounded-[9px] border border-[#d2d2d7] bg-white px-2.5 text-[13px] text-[#1d1d1f] focus:border-[#0071e3] focus:outline-none';

const BRAND_SWATCHES = [
  { label: 'Classic Ink', hex: '#111111' },
  { label: 'Crimson', hex: '#B91C1C' },
  { label: 'Maroon', hex: '#7F1D1D' },
  { label: 'Heritage', hex: '#92400E' },
  { label: 'Forest', hex: '#14532D' },
];

export function PdfLetterheadEditor({
  business,
  onChange,
  embedded = false,
}: PdfLetterheadEditorProps) {
  const [open, setOpen] = useState(embedded);
  const lh = business.pdfLetterhead ?? {};
  const [contactDraft, setContactDraft] = useState(() =>
    (lh.contactLines ?? []).join('\n')
  );

  useEffect(() => {
    setContactDraft((business.pdfLetterhead?.contactLines ?? []).join('\n'));
  }, [business.slug]);

  const patchLh = (patch: Partial<PdfLetterheadConfig>) => {
    onChange({
      ...business,
      pdfLetterhead: {
        ...(business.pdfLetterhead ?? {}),
        ...patch,
      },
    });
  };

  const socialHandles = lh.socialHandles ?? [];
  const configuredCount = [
    lh.topBlessing,
    lh.officeAddress,
    lh.contactLines?.length ? 'y' : '',
    lh.socialHandles?.length ? 'y' : '',
    lh.brandPrimaryColor && lh.brandPrimaryColor !== '#111111' ? 'y' : '',
    lh.showQrCode !== false ? 'qr' : '',
  ].filter(Boolean).length;

  const innerBody = (
        <div className={embedded ? 'space-y-4' : 'border-t border-[#f0f0f0] p-5 pt-4 space-y-4'}>
          {/* Header Font & Brand Accent Color */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-[12px] border border-[#ececef] bg-[#fafafc] p-3 space-y-2">
              <label className="block text-[12.5px] font-semibold text-[#1d1d1f]">
                Letterhead Title &amp; Rule Color
              </label>
              <div className="flex flex-wrap items-center gap-1.5">
                {BRAND_SWATCHES.map((sw) => {
                  const active =
                    (lh.brandPrimaryColor || '#111111').toUpperCase() ===
                    sw.hex.toUpperCase();
                  return (
                    <button
                      key={sw.hex}
                      type="button"
                      title={sw.label}
                      onClick={() => patchLh({ brandPrimaryColor: sw.hex })}
                      className={`h-7 px-2.5 rounded-full text-[11px] font-medium border cursor-pointer flex items-center gap-1.5 ${
                        active
                          ? 'border-[#1d1d1f] bg-white text-[#1d1d1f]'
                          : 'border-[#e0e0e0] bg-white text-[#555559]'
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: sw.hex }}
                      />
                      <span>{sw.label}</span>
                    </button>
                  );
                })}
                <input
                  type="color"
                  title="Custom Brand Color"
                  value={lh.brandPrimaryColor || '#111111'}
                  onChange={(e) => patchLh({ brandPrimaryColor: e.target.value })}
                  className="h-7 w-9 rounded-[6px] border border-[#d2d2d7] bg-white p-0.5 cursor-pointer"
                />
              </div>
            </div>

            <div className="rounded-[12px] border border-[#ececef] bg-[#fafafc] p-3 space-y-2">
              <label className="block text-[12.5px] font-semibold text-[#1d1d1f]">
                Header Typography Style
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'modern', label: 'Modern Clean', sub: 'Sharp bold sans' },
                    { id: 'classic', label: 'Classic Serif', sub: 'Traditional letterhead' },
                  ] as const
                ).map((opt) => {
                  const active = (lh.fontStyle || 'modern') === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => patchLh({ fontStyle: opt.id })}
                      className={`rounded-[9px] border px-2.5 py-1.5 text-left cursor-pointer ${
                        active
                          ? 'border-[#0071e3] bg-[#e8f2ff]/60'
                          : 'border-[#d2d2d7] bg-white'
                      }`}
                    >
                      <span className="block text-[12px] font-semibold text-[#1d1d1f]">
                        {opt.label}
                      </span>
                      <span className="block text-[10.5px] text-[#6e6e73]">
                        {opt.sub}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Top Blessing + Office Address */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-semibold text-[#1d1d1f] mb-1">
                Top Blessing / Header Invocation (optional)
              </label>
              <input
                type="text"
                maxLength={120}
                placeholder="|| Shree Ganeshay Namah ||"
                value={lh.topBlessing ?? ''}
                onChange={(e) => patchLh({ topBlessing: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#1d1d1f] mb-1">
                Office Address (for Letterhead Strip)
              </label>
              <input
                type="text"
                maxLength={240}
                placeholder="Opp. Darbar School, Mount Road, Abu Road (Raj.)"
                value={lh.officeAddress ?? ''}
                onChange={(e) => patchLh({ officeAddress: e.target.value })}
                className={inputCls}
              />
            </div>
          </div>

          {/* Contact Persons / Phone Lines */}
          <div>
            <label className="block text-[12px] font-semibold text-[#1d1d1f] mb-1">
              Contact Names &amp; Phone Numbers (1 per line · auto-placed Left &amp; Right)
            </label>
            <textarea
              rows={3}
              placeholder={'Jeeturam Mali: 96946 08109\nKanaram Mali: 99286 34685\nKamlesh Mali: 77423 10021'}
              value={contactDraft}
              onChange={(e) => {
                setContactDraft(e.target.value);
                const parsed = e.target.value
                  .split('\n')
                  .map((s) => s.trim())
                  .filter(Boolean)
                  .slice(0, 6);
                patchLh({ contactLines: parsed });
              }}
              className="w-full rounded-[9px] border border-[#d2d2d7] bg-white px-2.5 py-2 text-[13px] text-[#1d1d1f] focus:border-[#0071e3] focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-[#6e6e73]">
              Leave empty to show the default Call Phone ({business.displayPhone || 'from Business Info'}). Licenses (FSSAI / MSME) come from Header Licenses above.
            </p>
          </div>

          {/* Live Scannable QR Code */}
          <div className="rounded-[12px] border border-[#ececef] bg-[#fafafc] p-3 space-y-2.5">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={lh.showQrCode !== false}
                onChange={(e) => patchLh({ showQrCode: e.target.checked })}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#0066cc]"
              />
              <span>
                <span className="block text-[13px] font-semibold text-[#1d1d1f]">
                  Include Scannable Live Menu QR Code
                </span>
                <span className="block text-[11.5px] text-[#6e6e73]">
                  Customer scans QR from PDF to open /{business.slug} directly.
                </span>
              </span>
            </label>

            {lh.showQrCode !== false && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pl-6">
                <input
                  type="url"
                  maxLength={300}
                  placeholder={`Auto: https://menuslip.vercel.app/${business.slug}`}
                  value={lh.qrTargetUrl ?? ''}
                  onChange={(e) => patchLh({ qrTargetUrl: e.target.value })}
                  className={inputCls}
                />
                <input
                  type="text"
                  maxLength={40}
                  placeholder="QR Caption (optional, e.g. Scan for Menu)"
                  value={lh.qrCaption ?? ''}
                  onChange={(e) => patchLh({ qrCaption: e.target.value })}
                  className={inputCls}
                />
              </div>
            )}
          </div>

          {/* Social Media Handles */}
          <div className="rounded-[12px] border border-[#ececef] bg-[#fafafc] p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[12.5px] font-semibold text-[#1d1d1f]">
                  Social Media Handles on PDF Letterhead
                </p>
                <p className="text-[11px] text-[#6e6e73]">
                  Shown neatly below the QR code. If empty, handles are pulled automatically from Header Links above.
                </p>
              </div>
              {socialHandles.length < 6 && (
                <button
                  type="button"
                  onClick={() =>
                    patchLh({
                      socialHandles: [
                        ...socialHandles,
                        { platform: 'instagram', handle: '' },
                      ],
                    })
                  }
                  className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#0071e3] cursor-pointer shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Handle
                </button>
              )}
            </div>

            {socialHandles.map((sh, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <select
                  value={sh.platform}
                  onChange={(e) => {
                    const next = [...socialHandles];
                    next[idx] = {
                      ...next[idx],
                      platform: e.target.value as PdfSocialPlatform,
                    };
                    patchLh({ socialHandles: next });
                  }}
                  className="h-[36px] rounded-[9px] border border-[#d2d2d7] bg-white px-2 text-[12.5px] text-[#1d1d1f]"
                >
                  <option value="instagram">Instagram</option>
                  <option value="facebook">Facebook</option>
                  <option value="youtube">YouTube</option>
                  <option value="website">Website</option>
                </select>
                <input
                  type="text"
                  maxLength={80}
                  placeholder="@brahmani.caterers"
                  value={sh.handle}
                  onChange={(e) => {
                    const next = [...socialHandles];
                    next[idx] = { ...next[idx], handle: e.target.value };
                    patchLh({ socialHandles: next });
                  }}
                  className={inputCls}
                />
                <button
                  type="button"
                  onClick={() =>
                    patchLh({
                      socialHandles: socialHandles.filter((_, i) => i !== idx),
                    })
                  }
                  className="p-1.5 text-[#d70015] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          {/* Watermark & Veg Seal */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11.5px] font-semibold text-[#1d1d1f] mb-1">
                Center Watermark Size
              </label>
              <select
                value={lh.watermarkScale ?? 'xl'}
                onChange={(e) =>
                  patchLh({
                    watermarkScale: e.target.value as PdfLetterheadConfig['watermarkScale'],
                  })
                }
                className={inputCls}
              >
                <option value="xl">Full-Page XL (Classic)</option>
                <option value="lg">Large</option>
                <option value="md">Medium</option>
              </select>
            </div>

            <div>
              <label className="block text-[11.5px] font-semibold text-[#1d1d1f] mb-1">
                Watermark Visibility
              </label>
              <select
                value={String(lh.watermarkOpacity ?? 0.085)}
                onChange={(e) =>
                  patchLh({ watermarkOpacity: Number(e.target.value) })
                }
                className={inputCls}
              >
                <option value="0.055">Subtle (5.5%)</option>
                <option value="0.085">Standard (8.5%)</option>
                <option value="0.12">Clear Print (12%)</option>
              </select>
            </div>

            <label className="flex items-center gap-2 rounded-[9px] border border-[#d2d2d7] bg-white px-3 py-2 cursor-pointer self-end h-[36px]">
              <input
                type="checkbox"
                checked={lh.showVegBadge ?? Boolean(business.isPureVeg)}
                onChange={(e) => patchLh({ showVegBadge: e.target.checked })}
                className="h-4 w-4 accent-[#166534]"
              />
              <span className="text-[12.5px] font-medium text-[#1d1d1f]">
                100% Pure Veg Seal
              </span>
            </label>
          </div>
        </div>
  );

  if (embedded) {
    return innerBody;
  }

  return (
    <div className="rounded-[18px] border border-[#e0e0e0] bg-white overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left hover:bg-[#fafafc] cursor-pointer"
      >
        <div>
          <p className="text-[14px] font-semibold text-[#1d1d1f]">
            A4 PDF Letterhead, QR Code &amp; Branding
          </p>
          <p className="mt-0.5 text-[12px] text-[#6e6e73]">
            Customize shop-style A4 letterhead: phones, office address, live menu QR code, social handles, brand color &amp; full-page watermark.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {configuredCount > 0 && (
            <span className="rounded-full bg-[#e8f2ff] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#0066cc]">
              QR + {configuredCount}
            </span>
          )}
          <ChevronDown
            className={`h-4 w-4 text-[#6e6e73] transition-transform ${open ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </div>
      </button>

      {open && innerBody}
    </div>
  );
}
