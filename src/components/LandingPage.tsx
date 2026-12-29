import { useMemo, useRef, useState } from 'react';
import { motion, useScroll, useTransform } from 'motion/react';
import { ArrowRight, Check, Copy } from 'lucide-react';
import { MenuslipLogo } from './MenuslipLogo';
import { ChromaticWebGLHero } from './landing/ChromaticWebGLHero';
import {
  EDITORIAL_EASE,
  LetterReveal,
  MagneticButton,
  StaggerBlock,
} from './landing/MotionPrimitives';
import { HeroSlipStage, WorkflowShowcase } from './landing/LandingVisuals';
import {
  formatFriendlyError,
  slugifyBrandName,
  submitOnboardingRequest,
} from '../lib/catererStore';

const SUBMIT_COOLDOWN_KEY = 'menuslip_onboard_last_ts';
const SUBMIT_COOLDOWN_MS = 60_000;

export function LandingPage() {
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Scroll-linked Night → Day transition
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start start', 'end end'],
  });

  // Smoothly drives WebGL shader & surface shift during the first half of scroll
  const daylight = useTransform(scrollYProgress, [0.06, 0.44], [0, 1]);
  const pageBg = useTransform(
    scrollYProgress,
    [0.06, 0.24, 0.44],
    ['#060D15', '#1B283A', '#EFF2F6']
  );
  const pageInk = useTransform(
    scrollYProgress,
    [0.10, 0.30, 0.42],
    ['#F4F6FA', '#E5EAF2', '#0F172A']
  );
  const headerBg = useTransform(
    scrollYProgress,
    [0.08, 0.38],
    ['rgba(6, 13, 21, 0.68)', 'rgba(239, 242, 246, 0.84)']
  );
  const headerBorder = useTransform(
    scrollYProgress,
    [0.08, 0.38],
    ['rgba(255, 255, 255, 0.08)', 'rgba(15, 23, 42, 0.08)']
  );
  const darkLogoOpacity = useTransform(scrollYProgress, [0.18, 0.34], [1, 0]);
  const lightLogoOpacity = useTransform(scrollYProgress, [0.18, 0.34], [0, 1]);

  // Existing onboarding form state & logic (preserved 100%)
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
    <motion.div
      id="top"
      ref={containerRef}
      style={{ backgroundColor: pageBg, color: pageInk }}
      className="ms-landing relative min-h-screen overflow-x-clip"
    >
      {/* Subtle scroll-reactive WebGL ambient chromatic veil across the top fold */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 opacity-45"
      >
        <ChromaticWebGLHero daylight={daylight} variant="ambient" />
      </div>

      {/* Scroll-adaptive Header */}
      <motion.header
        style={{
          backgroundColor: headerBg,
          borderBottomColor: headerBorder,
          backdropFilter: 'blur(20px) saturate(160%)',
          WebkitBackdropFilter: 'blur(20px) saturate(160%)',
        }}
        className="sticky top-0 z-40 h-[64px] border-b"
      >
        <div className="mx-auto flex h-full max-w-[1280px] items-center justify-between gap-6 px-6 sm:px-8">
          <a
            href="#top"
            aria-label="Menuslip home"
            className="relative inline-flex h-[28px] items-center whitespace-nowrap shrink-0"
          >
            <motion.span style={{ opacity: darkLogoOpacity }} className="inline-flex">
              <MenuslipLogo size="md" tone="dark" />
            </motion.span>
            <motion.span
              style={{ opacity: lightLogoOpacity }}
              className="pointer-events-none absolute inset-0 inline-flex items-center"
            >
              <MenuslipLogo size="md" tone="light" />
            </motion.span>
          </a>

          <nav className="hidden items-center gap-8 text-[13.5px] font-medium md:flex">
            <a href="#workflow" className="opacity-75 hover:opacity-100 transition-opacity">
              Workflow
            </a>
            <a href="#capabilities" className="opacity-75 hover:opacity-100 transition-opacity">
              Controls
            </a>
            <a href="#onboard" className="opacity-75 hover:opacity-100 transition-opacity">
              Request link
            </a>
          </nav>

          <MagneticButton
            href="#onboard"
            className="inline-flex h-[38px] items-center justify-center gap-1.5 rounded-[10px] bg-[#2563EB] px-4 text-[13px] font-medium text-white hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0"
          >
            <span>Get your link</span>
          </MagneticButton>
        </div>
      </motion.header>

      <main className="relative z-10">
        {/* ACT I — NIGHT WEBGL HERO (Strict 12-column editorial grid) */}
        <section className="mx-auto flex min-h-[calc(100vh-64px)] max-w-[1280px] items-center px-6 py-14 sm:px-8 lg:py-20">
          <div className="grid w-full grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10">
            {/* Left 7 columns — Type scale + Letter-by-letter reveal */}
            <div className="lg:col-span-7">
              <motion.p
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.04, ease: EDITORIAL_EASE }}
                className="ms-mono text-[12px] text-white/60"
              >
                Unlisted catering links · Built for WhatsApp
              </motion.p>

              <LetterReveal
                as="h1"
                text="Mobile order slips for caterers"
                delay={0.12}
                charStagger={0.019}
                className="mt-5 text-[clamp(2.4rem,5.4vw,4.75rem)] leading-[1.03] font-medium tracking-[-0.038em] text-white"
              />

              <motion.p
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 0.42, ease: EDITORIAL_EASE }}
                className="mt-6 max-w-[48ch] text-[17px] leading-[1.58] text-white/70 sm:text-[18px]"
              >
                Replace static PDF menus with a private catering slip at your own
                direct URL. Buyers pick dishes within your package limits and send
                a clean shortlist or branded PDF code back on WhatsApp.
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 0.54, ease: EDITORIAL_EASE }}
                className="mt-9 flex flex-wrap items-center gap-5"
              >
                <MagneticButton
                  href="#onboard"
                  className="group inline-flex h-[48px] items-center justify-center gap-2 rounded-[12px] bg-[#2563EB] px-6 text-[15px] font-medium text-white hover:bg-[#1D4ED8] transition-colors whitespace-nowrap"
                >
                  <span>Get your private link</span>
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                    strokeWidth={1.75}
                  />
                </MagneticButton>

                <a
                  href="#workflow"
                  className="group inline-flex h-[48px] items-center gap-1.5 px-1 text-[14.5px] font-medium text-white/80 hover:text-white transition-colors"
                >
                  <span>Explore live preview</span>
                  <ArrowRight
                    className="h-3.5 w-3.5 opacity-60 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:opacity-100"
                    strokeWidth={1.75}
                  />
                </a>
              </motion.div>

              {/* Quiet index row aligned to grid */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.8, delay: 0.72, ease: EDITORIAL_EASE }}
                className="mt-14 grid max-w-[540px] grid-cols-3 gap-6 border-t border-white/12 pt-6 text-[12.5px]"
              >
                <div>
                  <p className="ms-mono text-white">01</p>
                  <p className="mt-1 text-white/60">Zero buyer login</p>
                </div>
                <div>
                  <p className="ms-mono text-white">02</p>
                  <p className="mt-1 text-white/60">Branded English PDF</p>
                </div>
                <div>
                  <p className="ms-mono text-white">03</p>
                  <p className="mt-1 text-white/60">Live sheet sync</p>
                </div>
              </motion.div>
            </div>

            {/* Right 5 columns — 4:5 Chromatic WebGL Stage + 3D Glass Interactive Slip */}
            <div className="lg:col-span-5">
              <HeroSlipStage daylight={daylight} />
            </div>
          </div>
        </section>

        {/* ACT II — NIGHT → DAY TRANSITION + 12-COLUMN WORKFLOW PROOF */}
        <WorkflowShowcase />

        {/* ACT III — QUIET EDITORIAL CAPABILITIES (Daylight 12-column rhythm) */}
        <section
          id="capabilities"
          className="mx-auto max-w-[1280px] border-t border-[#0F172A]/10 px-6 py-24 sm:px-8"
        >
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <StaggerBlock className="lg:col-span-4">
              <p className="ms-mono text-[12px] text-[#2563EB]">Controls</p>
              <h2
                className="mt-3 font-medium tracking-[-0.03em] text-[#0F172A]"
                style={{ fontSize: 'clamp(1.75rem, 2.8vw, 2.35rem)', lineHeight: 1.12 }}
              >
                Built around how caterers actually quote.
              </h2>
            </StaggerBlock>

            <div className="lg:col-span-8 grid grid-cols-1 gap-x-8 gap-y-10 sm:grid-cols-2">
              {[
                {
                  index: '01',
                  title: 'Three pricing modes',
                  body: 'Show exact per-plate totals, display a rough range, or hide pricing completely and collect selections for a custom rate.',
                },
                {
                  index: '02',
                  title: 'Split diet & Jain rules',
                  body: 'Keep Pure Veg, Jain (customizable label), and separate Veg plus Non-Veg guest counts clean inside one event slip.',
                },
                {
                  index: '03',
                  title: 'Multi-function weddings',
                  body: 'Let families add Haldi, Mehendi, Sangeet, and Reception guest breakdowns alongside their primary function.',
                },
                {
                  index: '04',
                  title: 'Private unlisted access',
                  body: 'Share /yourbusiness directly on WhatsApp. No public marketplace listing, no competing caterers next to your link.',
                },
              ].map((cap, idx) => (
                <StaggerBlock
                  key={cap.index}
                  delay={idx * 0.06}
                  className="border-t border-[#0F172A]/10 pt-5"
                >
                  <p className="ms-mono text-[11px] text-[#64748B]">{cap.index}</p>
                  <h3 className="mt-2 text-[17px] font-semibold tracking-[-0.015em] text-[#0F172A]">
                    {cap.title}
                  </h3>
                  <p className="mt-2 text-[14.5px] leading-[1.58] text-[#475569]">
                    {cap.body}
                  </p>
                </StaggerBlock>
              ))}
            </div>
          </div>
        </section>

        {/* ACT IV — DAYLIGHT ONBOARDING DESK (12-column split, 100% real submission logic) */}
        <section
          id="onboard"
          className="mx-auto max-w-[1280px] border-t border-[#0F172A]/10 px-6 py-24 sm:px-8 lg:py-28"
        >
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start">
            <StaggerBlock className="lg:col-span-5">
              <p className="ms-mono text-[12px] text-[#2563EB]">Onboarding</p>
              <h2
                className="mt-3 font-medium tracking-[-0.03em] text-[#0F172A]"
                style={{ fontSize: 'clamp(1.9rem, 3.4vw, 2.75rem)', lineHeight: 1.08 }}
              >
                Get your private link.
              </h2>
              <p className="mt-4 max-w-[40ch] text-[15px] leading-[1.6] text-[#475569]">
                Share your business name, city, and WhatsApp number. We configure
                your menu rules, dish caps, and unlisted{' '}
                <span className="ms-mono text-[13.5px] text-[#0F172A]">
                  /{liveSlug || 'yourbusiness'}
                </span>{' '}
                link.
              </p>
            </StaggerBlock>

            <StaggerBlock delay={0.08} className="lg:col-span-7">
              <div className="ms-glass-light rounded-[24px] p-6 sm:p-8 text-[#0F172A]">
                {submitted ? (
                  <div className="space-y-4">
                    <div>
                      <p className="ms-mono text-[11px] text-[#1D4ED8]">Request recorded</p>
                      <p className="mt-1 text-[20px] font-semibold tracking-[-0.02em] text-[#0F172A]">
                        {submitted.bizName} · {submitted.city}
                      </p>
                      <p className="mt-1 text-[14px] text-[#475569]">
                        Requested link:{' '}
                        <span className="ms-mono font-medium text-[#1D4ED8]">
                          /{submitted.slug}
                        </span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      <MagneticButton
                        type="button"
                        onClick={() => void copyBrief()}
                        className="inline-flex h-[44px] items-center gap-2 rounded-[10px] bg-[#2563EB] px-5 text-[14px] font-medium text-white hover:bg-[#1D4ED8] transition-colors cursor-pointer"
                      >
                        {copied ? (
                          <>
                            <Check className="h-4 w-4" strokeWidth={1.75} />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-4 w-4" strokeWidth={1.75} />
                            <span>Copy details</span>
                          </>
                        )}
                      </MagneticButton>
                      <button
                        type="button"
                        onClick={() => setSubmitted(null)}
                        className="h-[44px] px-3 text-[14px] font-medium text-[#475569] hover:text-[#0F172A] transition-colors cursor-pointer"
                      >
                        Edit request
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} noValidate className="space-y-4">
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

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="ms-biz-name"
                          className="block text-[12.5px] font-medium text-[#334155]"
                        >
                          Business name
                        </label>
                        <input
                          id="ms-biz-name"
                          type="text"
                          required
                          maxLength={80}
                          placeholder="Shree Caterers"
                          value={bizName}
                          onChange={(e) => {
                            setBizName(e.target.value);
                            if (!slugTouched) {
                              setDesiredSlug(slugifyBrandName(e.target.value));
                            }
                          }}
                          className="mt-1.5 h-[46px] w-full rounded-[10px] border border-[#0F172A]/12 bg-white px-3.5 text-[15px] text-[#0F172A] placeholder:text-[#94A3B8] transition-colors focus:border-[#2563EB]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="ms-biz-city"
                          className="block text-[12.5px] font-medium text-[#334155]"
                        >
                          City
                        </label>
                        <input
                          id="ms-biz-city"
                          type="text"
                          required
                          maxLength={60}
                          placeholder="Agra"
                          value={bizCity}
                          onChange={(e) => setBizCity(e.target.value)}
                          className="mt-1.5 h-[46px] w-full rounded-[10px] border border-[#0F172A]/12 bg-white px-3.5 text-[15px] text-[#0F172A] placeholder:text-[#94A3B8] transition-colors focus:border-[#2563EB]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="ms-biz-slug"
                          className="block text-[12.5px] font-medium text-[#334155]"
                        >
                          Desired link
                        </label>
                        <div className="mt-1.5 flex h-[46px] items-center rounded-[10px] border border-[#0F172A]/12 bg-white px-3.5 transition-colors focus-within:border-[#2563EB]">
                          <span className="ms-mono shrink-0 text-[13px] text-[#94A3B8]">
                            /
                          </span>
                          <input
                            id="ms-biz-slug"
                            type="text"
                            required
                            maxLength={60}
                            placeholder="shree-caterers"
                            value={slugTouched ? desiredSlug : liveSlug}
                            onChange={(e) => {
                              setSlugTouched(true);
                              setDesiredSlug(
                                e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '')
                              );
                            }}
                            className="ms-mono h-full w-full min-w-[72px] bg-transparent pl-1 text-[13.5px] font-medium text-[#1D4ED8] outline-none placeholder:text-[#94A3B8]"
                          />
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="ms-biz-phone"
                          className="block text-[12.5px] font-medium text-[#334155]"
                        >
                          WhatsApp number
                        </label>
                        <input
                          id="ms-biz-phone"
                          type="tel"
                          required
                          maxLength={24}
                          placeholder="9876543210"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          className="ms-mono mt-1.5 h-[46px] w-full rounded-[10px] border border-[#0F172A]/12 bg-white px-3.5 text-[15px] text-[#0F172A] placeholder:text-[#94A3B8] transition-colors focus:border-[#2563EB]"
                        />
                      </div>
                    </div>

                    {formError && (
                      <p role="alert" className="text-[13px] font-medium text-[#B91C1C]">
                        {formError}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                      <span className="ms-mono text-[12px] text-[#64748B]">
                        menuslip.vercel.app/{liveSlug || 'yourbusiness'}
                      </span>

                      <MagneticButton
                        type="submit"
                        disabled={submitting}
                        className="group inline-flex h-[46px] items-center justify-center gap-2 rounded-[10px] bg-[#2563EB] px-6 text-[14.5px] font-medium text-white hover:bg-[#1D4ED8] transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
                      >
                        <span>{submitting ? 'Sending...' : 'Request link'}</span>
                        {!submitting && (
                          <ArrowRight
                            className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                            strokeWidth={1.75}
                          />
                        )}
                      </MagneticButton>
                    </div>
                  </form>
                )}
              </div>
            </StaggerBlock>
          </div>
        </section>
      </main>

      {/* Quiet Single-Row Footer */}
      <footer className="relative z-10 border-t border-[#0F172A]/10 py-8">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 px-6 text-[13px] text-[#64748B] sm:px-8">
          <MenuslipLogo size="sm" tone="light" />
          <span>Private catering links · © 2026</span>
        </div>
      </footer>
    </motion.div>
  );
}
