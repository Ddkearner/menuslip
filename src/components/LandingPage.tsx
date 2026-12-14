import { useMemo, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { MenuslipLogo } from './MenuslipLogo';
import {
  formatFriendlyError,
  slugifyBrandName,
  submitOnboardingRequest,
} from '../lib/catererStore';

const SUBMIT_COOLDOWN_KEY = 'menuslip_onboard_last_ts';
const SUBMIT_COOLDOWN_MS = 60_000;

export function LandingPage() {
  const [bizName, setBizName] = useState('');
  const [bizCity, setBizCity] = useState('');
  const [desiredSlug, setDesiredSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [phone, setPhone] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<{
    bizName: string;
    city: string;
    slug: string;
    phone: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const liveSlug = useMemo(() => {
    const raw = (slugTouched ? desiredSlug : slugifyBrandName(bizName || ''))
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '');
    if (!bizName.trim() && !desiredSlug.trim()) return '';
    return raw;
  }, [bizName, desiredSlug, slugTouched]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const cleanName = bizName.trim();
    const cleanCity = bizCity.trim();
    const cleanPhone = phone.trim();
    const cleanSlug = (slugTouched ? desiredSlug : slugifyBrandName(cleanName))
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '')
      .replace(/^-+|-+$/g, '');

    if (cleanName.length < 2) {
      setFormError('Enter your business name.');
      return;
    }
    if (cleanCity.length < 2) {
      setFormError('Enter your city.');
      return;
    }
    if (cleanSlug.length < 2) {
      setFormError('Enter a valid URL name.');
      return;
    }
    if (cleanPhone.replace(/[^\d]/g, '').length < 10) {
      setFormError('Enter a valid 10-digit WhatsApp number.');
      return;
    }

    // Silent honeypot trap for automated spam bots
    if (honeypot.trim().length > 0) {
      setSubmitted({
        bizName: cleanName,
        city: cleanCity,
        slug: cleanSlug,
        phone: cleanPhone,
      });
      return;
    }

    try {
      const lastTs = Number(window.localStorage.getItem(SUBMIT_COOLDOWN_KEY) || '0');
      if (lastTs > 0 && Date.now() - lastTs < SUBMIT_COOLDOWN_MS) {
        const secs = Math.ceil((SUBMIT_COOLDOWN_MS - (Date.now() - lastTs)) / 1000);
        setFormError(`Please wait ${secs}s before submitting another request.`);
        return;
      }
    } catch {
      // Ignore storage errors
    }

    setFormError(null);
    setSubmitting(true);
    try {
      await submitOnboardingRequest({
        brandName: cleanName,
        city: cleanCity,
        desiredSlug: cleanSlug,
        whatsappNumber: cleanPhone,
      });
      try {
        window.localStorage.setItem(SUBMIT_COOLDOWN_KEY, String(Date.now()));
      } catch {
        // Ignore storage errors
      }
      setSubmitted({
        bizName: cleanName,
        city: cleanCity,
        slug: cleanSlug,
        phone: cleanPhone,
      });
    } catch (err) {
      setFormError(
        formatFriendlyError(err, 'Could not submit your request. Please try again.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  const copyBrief = async () => {
    if (!submitted) return;
    const text = `Menuslip Request\nBusiness: ${submitted.bizName}\nCity: ${submitted.city}\nLink: /${submitted.slug}\nWhatsApp: ${submitted.phone}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore
    }
  };

  return (
    <div
      id="top"
      className="superadmin-theme min-h-screen bg-[#F5F5F7] text-[#1D1D1F]"
    >
      {/* Clean Top Bar */}
      <header className="sticky top-0 z-30 h-[56px] sa-frosted border-b border-black/[0.08]">
        <div className="mx-auto flex h-full max-w-[960px] items-center justify-between gap-8 px-4 sm:px-6">
          <a
            href="#top"
            aria-label="Menuslip home"
            className="whitespace-nowrap shrink-0"
          >
            <MenuslipLogo size="md" tone="light" />
          </a>

          <a
            href="#onboard"
            className="sa-press inline-flex h-[36px] items-center justify-center rounded-full bg-[#0071E3] px-4 text-[13px] font-medium text-white hover:bg-[#0077ED] transition-colors whitespace-nowrap shrink-0"
          >
            Get Your Link
          </a>
        </div>
      </header>

      <main className="mx-auto max-w-[960px] px-4 py-12 sm:px-6 sm:py-16">
        {/* Compact Hero */}
        <section className="mx-auto max-w-[620px] text-center">
          <h1
            className="sa-display font-semibold tracking-[-0.03em] text-[#1D1D1F]"
            style={{
              fontSize: 'clamp(2.25rem, 4.5vw, 3.4rem)',
              lineHeight: 1.08,
              textWrap: 'balance',
            }}
          >
            Mobile order slips for caterers.
          </h1>

          <p className="mx-auto mt-4 max-w-[52ch] text-[17px] leading-[1.5] text-[#6E6E73]">
            Replace PDF menus with your own private catering slip. Buyers pick
            dishes within your package limits and send a clean shortlist on
            WhatsApp.
          </p>

          <div className="mt-7 flex items-center justify-center">
            <a
              href="#onboard"
              className="sa-press inline-flex h-[44px] items-center justify-center rounded-full bg-[#0071E3] px-6 text-[15px] font-medium text-white hover:bg-[#0077ED] transition-colors whitespace-nowrap shrink-0"
            >
              Get Your Link
            </a>
          </div>
        </section>

        {/* 3 Crisp Highlights — 2 lines max each */}
        <section className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-[18px] border border-[#E5E5EA] bg-white p-5">
            <h2 className="sa-display text-[16px] font-semibold text-[#1D1D1F]">
              Private direct link
            </h2>
            <p className="mt-1.5 text-[14px] leading-[1.45] text-[#6E6E73]">
              Share your private <span className="text-[#1D1D1F]">/mybusiness</span>{' '}
              link on WhatsApp. No public listing or business URL disclosure.
            </p>
          </div>

          <div className="rounded-[18px] border border-[#E5E5EA] bg-white p-5">
            <h2 className="sa-display text-[16px] font-semibold text-[#1D1D1F]">
              Your rules &amp; pricing
            </h2>
            <p className="mt-1.5 text-[14px] leading-[1.45] text-[#6E6E73]">
              Enforce dish caps per course. Show exact estimates, a rough range,
              or hide prices completely.
            </p>
          </div>

          <div className="rounded-[18px] border border-[#E5E5EA] bg-white p-5">
            <h2 className="sa-display text-[16px] font-semibold text-[#1D1D1F]">
              Zero buyer login
            </h2>
            <p className="mt-1.5 text-[14px] leading-[1.45] text-[#6E6E73]">
              Opens fast on mobile data. Families and HR teams share one link and
              send back a ready WhatsApp slip.
            </p>
          </div>
        </section>

        {/* Compact Onboarding Card */}
        <section
          id="onboard"
          className="mt-10 rounded-[22px] border border-[#E5E5EA] bg-white p-6 sm:p-8"
        >
          <div className="mx-auto max-w-[540px]">
            <h2 className="sa-display text-[24px] font-semibold tracking-[-0.02em] text-[#1D1D1F]">
              Get your private link.
            </h2>
            <p className="mt-1.5 text-[15px] leading-[1.45] text-[#6E6E73]">
              We configure your menu rules and set up your unlisted{' '}
              <span className="text-[#1D1D1F]">/mybusiness</span> link.
            </p>

            {submitted ? (
              <div className="mt-6 rounded-[16px] border border-[#E5E5EA] bg-[#F5F5F7] p-5">
                <p className="text-[15px] font-semibold text-[#1D1D1F]">
                  {submitted.bizName} · {submitted.city}
                </p>
                <p className="mt-1 text-[14px] text-[#6E6E73]">
                  Requested link:{' '}
                  <span className="font-medium text-[#0066CC]">
                    /{submitted.slug}
                  </span>
                </p>

                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => void copyBrief()}
                    className="sa-press inline-flex h-[40px] items-center gap-1.5 rounded-full bg-[#0071E3] px-5 text-[14px] font-medium text-white cursor-pointer"
                  >
                    {copied ? (
                      <>
                        <Check className="h-4 w-4" aria-hidden="true" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4" aria-hidden="true" />
                        <span>Copy Details</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSubmitted(null)}
                    className="h-[40px] px-3 text-[14px] text-[#0066CC] hover:underline cursor-pointer"
                  >
                    Edit
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-3.5">
                <div aria-hidden="true" className="hidden">
                  <label htmlFor="onboard-website">Website</label>
                  <input
                    id="onboard-website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={honeypot}
                    onChange={(e) => setHoneypot(e.target.value)}
                  />
                </div>
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <input
                    type="text"
                    required
                    maxLength={80}
                    aria-label="Business name"
                    placeholder="Business name"
                    value={bizName}
                    onChange={(e) => {
                      setBizName(e.target.value);
                      if (!slugTouched) {
                        setDesiredSlug(slugifyBrandName(e.target.value));
                      }
                    }}
                    className="h-[44px] w-full rounded-[12px] border border-[#D2D2D7] bg-white px-3.5 text-[15px] text-[#1D1D1F] placeholder:text-[#86868B]"
                  />
                  <input
                    type="text"
                    required
                    maxLength={60}
                    aria-label="City"
                    placeholder="City"
                    value={bizCity}
                    onChange={(e) => setBizCity(e.target.value)}
                    className="h-[44px] w-full rounded-[12px] border border-[#D2D2D7] bg-white px-3.5 text-[15px] text-[#1D1D1F] placeholder:text-[#86868B]"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div className="flex h-[44px] items-center rounded-[12px] border border-[#D2D2D7] bg-white px-3.5">
                    <span className="shrink-0 text-[14px] text-[#86868B]">
                      /
                    </span>
                    <input
                      type="text"
                      required
                      maxLength={60}
                      aria-label="Desired link name"
                      placeholder="mybusiness"
                      value={slugTouched ? desiredSlug : liveSlug}
                      onChange={(e) => {
                        setSlugTouched(true);
                        setDesiredSlug(
                          e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '')
                        );
                      }}
                      className="h-full w-full min-w-[72px] bg-transparent pl-0.5 text-[14px] font-medium text-[#0066CC] outline-none placeholder:text-[#86868B]"
                    />
                  </div>

                  <input
                    type="tel"
                    required
                    maxLength={24}
                    aria-label="WhatsApp number"
                    placeholder="WhatsApp number"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="h-[44px] w-full rounded-[12px] border border-[#D2D2D7] bg-white px-3.5 text-[15px] text-[#1D1D1F] tabular-nums placeholder:text-[#86868B]"
                  />
                </div>

                {formError && (
                  <p role="alert" className="text-[13px] text-[#D70015]">
                    {formError}
                  </p>
                )}

                <div className="pt-1">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="sa-press inline-flex h-[44px] items-center justify-center rounded-full bg-[#0071E3] px-6 text-[15px] font-medium text-white hover:bg-[#0077ED] transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
                  >
                    {submitting ? 'Sending...' : 'Request Link'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </section>
      </main>

      {/* Quiet 1-line Footer */}
      <footer className="border-t border-black/[0.06] py-6">
        <div className="mx-auto flex max-w-[960px] flex-wrap items-center justify-between gap-3 px-4 text-[13px] text-[#6E6E73] sm:px-6">
          <MenuslipLogo size="sm" tone="light" />
          <span>Private business links only · © 2026</span>
        </div>
      </footer>
    </div>
  );
}
