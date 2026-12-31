import { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  Check,
  Copy,
  ExternalLink,
  FileText,
  Image,
  IndianRupee,
  Languages,
  ListChecks,
  Palette,
  Send,
  Settings2,
  ShieldCheck,
  Smartphone,
  Table2,
  Tent,
  UtensilsCrossed,
} from 'lucide-react';
import { MenuslipLogo } from './MenuslipLogo';
import {
  fetchLandingDemoLinks,
  formatFriendlyError,
  slugifyBrandName,
  submitOnboardingRequest,
  type LandingDemoLinks,
} from '../lib/catererStore';

const SUBMIT_COOLDOWN_KEY = 'menuslip_onboard_last_ts';
const SUBMIT_COOLDOWN_MS = 60_000;

const CORE_FEATURES = [
  {
    icon: CalendarDays,
    title: 'Multi-Function Weddings',
    desc: 'Haldi, Mehndi, Sangeet, Wedding, Reception — let clients pick separate menus or setups for each function in one link.',
  },
  {
    icon: FileText,
    title: 'Branded PDF & Slip Code',
    desc: 'Clients download a neat PDF with your logo, phone, guest count, and selected items, and send a short confirmation code on WhatsApp.',
  },
  {
    icon: Image,
    title: 'Dish Photos & Setup Gallery',
    desc: 'Show real photos of your dishes, mandaps, and tent setups right on the slip. Fast loading on any phone.',
  },
  {
    icon: Table2,
    title: 'Google Sheet Auto-Entry',
    desc: 'Every WhatsApp enquiry saves automatically into your Google Sheet with client name, date, guests, items, and slip code.',
  },
  {
    icon: IndianRupee,
    title: 'Your Pricing, Your Way',
    desc: 'Show exact per-plate or per-day rates, show a rough budget range, or hide all prices and quote later on call.',
  },
  {
    icon: ListChecks,
    title: 'Custom Client Details Form',
    desc: 'Collect only what you need — event date, venue, meal type, dropdowns, or custom questions in your own order.',
  },
  {
    icon: Settings2,
    title: 'Edit Anytime From Phone',
    desc: 'Your private /manage page lets you update prices, items, photos, and view received slips anytime without a developer.',
  },
  {
    icon: Palette,
    title: 'Theme Colours & Swatches',
    desc: 'Match your brand colour and style. Decorators can even let clients pick colour themes with real setup photos.',
  },
  {
    icon: Languages,
    title: 'Multiple Indian Languages',
    desc: 'Run your slip in English, Hindi, Hinglish, or regional languages so every family member can select comfortably.',
  },
  {
    icon: ShieldCheck,
    title: 'Reviews, Maps & Booking Terms',
    desc: 'Add client reviews, Google Maps location, video reel link, and booking advance / UPI details right on your slip.',
  },
  {
    icon: Send,
    title: 'Pre-Filled Client Drafts',
    desc: 'Shortlist items for a busy client yourself and send them a ready link — they just review, adjust, and confirm.',
  },
  {
    icon: Smartphone,
    title: 'No App or Login Needed',
    desc: 'Opens directly in WhatsApp browser on any phone. Zero passwords or sign-ups for your customers.',
  },
] as const;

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
  const [demoLinks, setDemoLinks] = useState<LandingDemoLinks>({
    catererDemoUrl: '',
    tentDemoUrl: '',
  });

  useEffect(() => {
    let active = true;
    fetchLandingDemoLinks().then((links) => {
      if (active) setDemoLinks(links);
    });
    return () => {
      active = false;
    };
  }, []);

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
      setFormError('Enter a valid link name (letters or numbers).');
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
        <div className="mx-auto flex h-full max-w-[1040px] items-center justify-between gap-4 px-4 sm:px-6">
          <a
            href="#top"
            aria-label="Menuslip home"
            className="whitespace-nowrap shrink-0"
          >
            <MenuslipLogo size="md" tone="light" />
          </a>

          <nav className="hidden items-center gap-6 text-[13px] font-medium text-[#6E6E73] sm:flex">
            <a href="#who" className="hover:text-[#1D1D1F] transition-colors">
              Who It&apos;s For
            </a>
            <a href="#how" className="hover:text-[#1D1D1F] transition-colors">
              How It Works
            </a>
            <a href="#features" className="hover:text-[#1D1D1F] transition-colors">
              All Features
            </a>
          </nav>

          <a
            href="#onboard"
            className="sa-press inline-flex h-[36px] items-center justify-center rounded-full bg-[#0071E3] px-4 text-[13px] font-medium text-white hover:bg-[#0077ED] transition-colors whitespace-nowrap shrink-0"
          >
            Get Your Link
          </a>
        </div>
      </header>

      <main className="mx-auto max-w-[1040px] px-4 py-12 sm:px-6 sm:py-16">
        {/* Hero */}
        <section className="mx-auto max-w-[700px] text-center">
          <p className="inline-flex items-center rounded-full border border-[#E5E5EA] bg-white px-3.5 py-1 text-[12px] font-medium text-[#6E6E73]">
            Built for Caterers, Halwais, Tent &amp; Decor Businesses
          </p>

          <h1
            className="sa-display mt-4 font-semibold tracking-[-0.03em] text-[#1D1D1F]"
            style={{
              fontSize: 'clamp(2.2rem, 4.5vw, 3.4rem)',
              lineHeight: 1.08,
              textWrap: 'balance',
            }}
          >
            Turn messy menu PDFs into clean WhatsApp order slips.
          </h1>

          <p className="mx-auto mt-4 max-w-[56ch] text-[17px] leading-[1.5] text-[#6E6E73]">
            Send clients one private link on WhatsApp. They pick dishes or
            tent setups within your limits, download a branded PDF, and send a
            ready summary straight to your WhatsApp &amp; Google Sheet.
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <a
              href="#onboard"
              className="sa-press inline-flex h-[44px] items-center justify-center rounded-full bg-[#0071E3] px-6 text-[15px] font-medium text-white hover:bg-[#0077ED] transition-colors whitespace-nowrap shrink-0"
            >
              Get Your Link
            </a>
            {demoLinks.catererDemoUrl && (
              <a
                href={demoLinks.catererDemoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-[44px] items-center justify-center gap-1.5 rounded-full border border-[#D2D2D7] bg-white px-5 text-[14px] font-medium text-[#1D1D1F] hover:bg-[#FAFAFC] transition-colors whitespace-nowrap shrink-0"
              >
                <span>Caterer Live Demo</span>
                <ExternalLink className="h-3.5 w-3.5 text-[#0071E3]" aria-hidden="true" />
              </a>
            )}
            {demoLinks.tentDemoUrl && (
              <a
                href={demoLinks.tentDemoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-[44px] items-center justify-center gap-1.5 rounded-full border border-[#D2D2D7] bg-white px-5 text-[14px] font-medium text-[#1D1D1F] hover:bg-[#FAFAFC] transition-colors whitespace-nowrap shrink-0"
              >
                <span>Tent &amp; Decor Demo</span>
                <ExternalLink className="h-3.5 w-3.5 text-[#0071E3]" aria-hidden="true" />
              </a>
            )}
            {!demoLinks.catererDemoUrl && !demoLinks.tentDemoUrl && (
              <a
                href="#features"
                className="inline-flex h-[44px] items-center justify-center rounded-full border border-[#D2D2D7] bg-white px-6 text-[15px] font-medium text-[#1D1D1F] hover:bg-[#FAFAFC] transition-colors whitespace-nowrap shrink-0"
              >
                See All Features
              </a>
            )}
          </div>
        </section>

        {/* Who It's For */}
        <section id="who" className="mt-14 scroll-mt-20">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-[20px] border border-[#E5E5EA] bg-white p-6">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-[12px] bg-[#0071E3]/10 text-[#0071E3]">
                <UtensilsCrossed className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="sa-display mt-4 text-[19px] font-semibold text-[#1D1D1F]">
                For Caterers &amp; Halwais
              </h2>
              <p className="mt-1.5 text-[14px] leading-[1.5] text-[#6E6E73]">
                Stop forwarding 20-page PDFs and fixing mistakes on phone calls.
              </p>
              <ul className="mt-4 space-y-2 text-[14px] text-[#1D1D1F]">
                <li className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#0071E3]" aria-hidden="true" />
                  <span>Packages like Silver, Gold, or Custom with item limits per section</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#0071E3]" aria-hidden="true" />
                  <span>Veg, Non-Veg &amp; Jain filters, plus Bulk / Per-Kg orders &amp; Live Counters</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#0071E3]" aria-hidden="true" />
                  <span>Multi-function weddings (Haldi, Sangeet, Shaadi) in one slip</span>
                </li>
              </ul>
              {demoLinks.catererDemoUrl && (
                <a
                  href={demoLinks.catererDemoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-flex items-center gap-1.5 text-[14px] font-medium text-[#0066CC] hover:underline"
                >
                  <span>View Live Caterer Example</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}
            </div>

            <div className="rounded-[20px] border border-[#E5E5EA] bg-white p-6">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-[12px] bg-[#0071E3]/10 text-[#0071E3]">
                <Tent className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="sa-display mt-4 text-[19px] font-semibold text-[#1D1D1F]">
                For Tent, Mandap &amp; Decorators
              </h2>
              <p className="mt-1.5 text-[14px] leading-[1.5] text-[#6E6E73]">
                Show your real work upfront and collect clear event requirements.
              </p>
              <ul className="mt-4 space-y-2 text-[14px] text-[#1D1D1F]">
                <li className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#0071E3]" aria-hidden="true" />
                  <span>Auto-sliding setup photo showcase &amp; full work-proof gallery</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#0071E3]" aria-hidden="true" />
                  <span>Colour &amp; theme swatches with your real setup photos attached</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#0071E3]" aria-hidden="true" />
                  <span>Event duration (days) multiplier for rentals, pandals, lighting &amp; seating</span>
                </li>
              </ul>
              {demoLinks.tentDemoUrl && (
                <a
                  href={demoLinks.tentDemoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-flex items-center gap-1.5 text-[14px] font-medium text-[#0066CC] hover:underline"
                >
                  <span>View Live Tent &amp; Decor Example</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how" className="mt-14 scroll-mt-20">
          <div className="text-center">
            <h2 className="sa-display text-[24px] font-semibold tracking-[-0.02em] text-[#1D1D1F]">
              How it works in 3 simple steps
            </h2>
            <p className="mt-1.5 text-[15px] text-[#6E6E73]">
              No complicated software. Built for how Indian event bookings actually happen.
            </p>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-[18px] border border-[#E5E5EA] bg-white p-5">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#F5F5F7] text-[13px] font-semibold text-[#1D1D1F]">
                1
              </span>
              <h3 className="sa-display mt-3 text-[16px] font-semibold text-[#1D1D1F]">
                Get your private link
              </h3>
              <p className="mt-1.5 text-[14px] leading-[1.45] text-[#6E6E73]">
                We set up your unlisted{' '}
                <span className="font-medium text-[#1D1D1F]">/yourbusiness</span>{' '}
                link with your menu, designs, limits, and branding.
              </p>
            </div>

            <div className="rounded-[18px] border border-[#E5E5EA] bg-white p-5">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#F5F5F7] text-[13px] font-semibold text-[#1D1D1F]">
                2
              </span>
              <h3 className="sa-display mt-3 text-[16px] font-semibold text-[#1D1D1F]">
                Share on WhatsApp
              </h3>
              <p className="mt-1.5 text-[14px] leading-[1.45] text-[#6E6E73]">
                Families or event planners open it on their phone (no login) and
                pick dishes, setups, and dates in 2 minutes.
              </p>
            </div>

            <div className="rounded-[18px] border border-[#E5E5EA] bg-white p-5">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#F5F5F7] text-[13px] font-semibold text-[#1D1D1F]">
                3
              </span>
              <h3 className="sa-display mt-3 text-[16px] font-semibold text-[#1D1D1F]">
                Receive slip, PDF &amp; Sheet row
              </h3>
              <p className="mt-1.5 text-[14px] leading-[1.45] text-[#6E6E73]">
                You get a clean WhatsApp message with a confirmation code,
                branded PDF, and auto-saved row in Google Sheets.
              </p>
            </div>
          </div>
        </section>

        {/* All Features */}
        <section id="features" className="mt-14 scroll-mt-20">
          <div className="text-center">
            <h2 className="sa-display text-[24px] font-semibold tracking-[-0.02em] text-[#1D1D1F]">
              Everything included — turn on only what you need
            </h2>
            <p className="mt-1.5 text-[15px] text-[#6E6E73]">
              Keep your slip ultra-simple, or switch on extra features as your business grows.
            </p>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {CORE_FEATURES.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-[18px] border border-[#E5E5EA] bg-white p-5"
                >
                  <div className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#F5F5F7] text-[#1D1D1F]">
                    <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                  </div>
                  <h3 className="sa-display mt-3 text-[16px] font-semibold text-[#1D1D1F]">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-[14px] leading-[1.45] text-[#6E6E73]">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Onboarding Card */}
        <section
          id="onboard"
          className="mt-14 scroll-mt-20 rounded-[22px] border border-[#E5E5EA] bg-white p-6 sm:p-8"
        >
          <div className="mx-auto max-w-[540px]">
            <h2 className="sa-display text-[24px] font-semibold tracking-[-0.02em] text-[#1D1D1F]">
              Get your private link.
            </h2>
            <p className="mt-1.5 text-[15px] leading-[1.45] text-[#6E6E73]">
              Share your business name and WhatsApp number. We&apos;ll set up
              your unlisted{' '}
              <span className="font-medium text-[#1D1D1F]">/yourbusiness</span>{' '}
              link and reach out on WhatsApp.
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
                    placeholder="Business name (e.g. Sharma Caterers)"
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
                      placeholder="yourbusiness"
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

      <footer className="border-t border-black/[0.06] py-8 text-center text-[13px] text-[#86868B]">
        <div className="mx-auto max-w-[1040px] px-4 sm:px-6">
          Menuslip · Private WhatsApp order slips for Caterers, Halwais, Tent &amp; Decorators.
        </div>
      </footer>
    </div>
  );
}
