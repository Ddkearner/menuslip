import { useState } from 'react';
import { Check, FileDown, FileSpreadsheet, Minus, Plus } from 'lucide-react';
import { motion } from 'motion/react';
import { ChromaticWebGLHero } from './ChromaticWebGLHero';
import { EDITORIAL_EASE, GlassCard3D, StaggerBlock } from './MotionPrimitives';
import type { MotionValue } from 'motion/react';

const HERO_DISHES = [
  { id: 'pt', name: 'Paneer Tikka Achari', jain: false },
  { id: 'ht', name: 'Haryali Veg Tikki', jain: true },
  { id: 'cb', name: 'Crispy Cheese Ball', jain: true },
  { id: 'ms', name: 'Mini Matar Samosa', jain: true },
] as const;

interface HeroSlipStageProps {
  daylight: MotionValue<number>;
}

export function HeroSlipStage({ daylight }: HeroSlipStageProps) {
  const [guests, setGuests] = useState(350);
  const [diet, setDiet] = useState<'veg' | 'jain'>('veg');
  const [picked, setPicked] = useState<string[]>(['pt', 'ht', 'cb']);

  const ratePerPlate = 800;
  const maxStarters = 3;

  const visibleDishes =
    diet === 'jain' ? HERO_DISHES.filter((d) => d.jain) : HERO_DISHES;

  const toggleDish = (id: string) => {
    setPicked((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= maxStarters) return prev;
      return [...prev, id];
    });
  };

  const validPickedCount = visibleDishes.filter((d) => picked.includes(d.id)).length;
  const total = guests * ratePerPlate;

  return (
    <div className="relative mx-auto w-full max-w-[460px] lg:max-w-none">
      {/* 4:5 Chromatic WebGL Vessel (mirrors reference composition) */}
      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[28px] border border-white/15 shadow-[0_32px_90px_-24px_rgba(0,0,0,0.75)]">
        <ChromaticWebGLHero daylight={daylight} variant="card" />

        {/* Subtle inner glass frame */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[28px] ring-1 ring-inset ring-white/15"
        />

        {/* Floating top metadata pill */}
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.52, ease: EDITORIAL_EASE }}
          className="ms-glass-dark absolute top-5 left-5 right-5 flex items-center justify-between rounded-[14px] px-3.5 py-2.5 text-[12px] text-white/90"
        >
          <span className="ms-mono truncate text-white/80">/shree-caterers</span>
          <span className="inline-flex items-center gap-1.5 font-medium text-white shrink-0">
            <span className="h-1.5 w-1.5 rounded-full bg-[#3B82F6]" />
            <span>Private link</span>
          </span>
        </motion.div>

        {/* Centerpiece 3D Glass Catering Slip */}
        <motion.div
          initial={{ opacity: 0, y: 26, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.85, delay: 0.34, ease: EDITORIAL_EASE }}
          className="absolute inset-x-4 bottom-4 sm:inset-x-6 sm:bottom-6"
        >
          <GlassCard3D tone="dark" maxTilt={6} className="rounded-[20px] p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-medium text-white/60">Royal Veg Package</p>
                <p className="mt-0.5 text-[15px] font-semibold text-white">
                  Event Menu Slip
                </p>
              </div>
              <div className="inline-flex rounded-[9px] border border-white/15 bg-black/25 p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setDiet('veg')}
                  className={`rounded-[7px] px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                    diet === 'veg' ? 'bg-white text-[#0B1220]' : 'text-white/70 hover:text-white'
                  }`}
                >
                  Veg
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDiet('jain');
                    setPicked((prev) =>
                      prev.filter((id) => HERO_DISHES.find((d) => d.id === id)?.jain)
                    );
                  }}
                  className={`rounded-[7px] px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                    diet === 'jain' ? 'bg-white text-[#0B1220]' : 'text-white/70 hover:text-white'
                  }`}
                >
                  Jain
                </button>
              </div>
            </div>

            {/* Guest stepper */}
            <div className="mt-3.5 flex items-center justify-between rounded-[12px] border border-white/12 bg-black/20 px-3 py-2">
              <span className="text-[12px] text-white/70">Guests</span>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  aria-label="Decrease guests"
                  onClick={() => setGuests((g) => Math.max(50, g - 50))}
                  className="inline-flex h-6 w-6 items-center justify-center rounded-[7px] border border-white/15 bg-white/10 text-white hover:bg-white/20 transition-colors cursor-pointer"
                >
                  <Minus className="h-3 w-3" strokeWidth={1.75} />
                </button>
                <span className="ms-mono w-10 text-center text-[13px] font-medium text-white">
                  {guests}
                </span>
                <button
                  type="button"
                  aria-label="Increase guests"
                  onClick={() => setGuests((g) => Math.min(2000, g + 50))}
                  className="inline-flex h-6 w-6 items-center justify-center rounded-[7px] border border-white/15 bg-white/10 text-white hover:bg-white/20 transition-colors cursor-pointer"
                >
                  <Plus className="h-3 w-3" strokeWidth={1.75} />
                </button>
              </div>
            </div>

            {/* Course cap list */}
            <div className="mt-3.5 space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-white/65">Starters</span>
                <span className="ms-mono text-white/85">
                  {validPickedCount} / {maxStarters} picked
                </span>
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {visibleDishes.slice(0, 3).map((dish) => {
                  const isOn = picked.includes(dish.id);
                  return (
                    <button
                      key={dish.id}
                      type="button"
                      onClick={() => toggleDish(dish.id)}
                      className={`flex items-center justify-between rounded-[10px] border px-3 py-2 text-left text-[12px] transition-colors cursor-pointer ${
                        isOn
                          ? 'border-white/30 bg-white/15 text-white'
                          : 'border-white/10 bg-black/15 text-white/70 hover:bg-white/10'
                      }`}
                    >
                      <span className="truncate font-medium">{dish.name}</span>
                      <span
                        className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[5px] border transition-colors ${
                          isOn
                            ? 'border-[#3B82F6] bg-[#3B82F6] text-white'
                            : 'border-white/25'
                        }`}
                      >
                        {isOn && <Check className="h-2.5 w-2.5" strokeWidth={2.5} />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Estimate footer */}
            <div className="mt-4 flex items-center justify-between border-t border-white/12 pt-3">
              <div>
                <p className="text-[11px] text-white/60">Estimate</p>
                <p className="ms-mono text-[15px] font-semibold text-white">
                  ₹{total.toLocaleString('en-IN')}
                </p>
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-[10px] bg-white px-3 py-2 text-[12px] font-medium text-[#0B1220]">
                <FileDown className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>PDF · MS-4821</span>
              </div>
            </div>
          </GlassCard3D>
        </motion.div>
      </div>
    </div>
  );
}

const CAP_DEMO_ITEMS = [
  { id: 'd1', name: 'Dal Makhani', course: 'Mains' },
  { id: 'd2', name: 'Kadai Paneer', course: 'Mains' },
  { id: 'd3', name: 'Panch Ratan Dal', course: 'Mains' },
  { id: 'd4', name: 'Navratan Pulao', course: 'Mains' },
  { id: 'd5', name: 'Kashmiri Dum Aloo', course: 'Mains' },
  { id: 'd6', name: 'Malai Kofta', course: 'Mains' },
] as const;

export function WorkflowShowcase() {
  const [selected, setSelected] = useState<string[]>(['d1', 'd2', 'd4']);
  const cap = 4;

  const toggle = (id: string) => {
    setSelected((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= cap) return prev;
      return [...prev, id];
    });
  };

  return (
    <section
      id="workflow"
      className="mx-auto max-w-[1280px] px-6 py-24 sm:px-8 lg:py-32"
    >
      {/* 12-Column Editorial Section Intro */}
      <StaggerBlock className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-7">
          <p className="ms-mono text-[12px] text-[#2563EB]">01 — 03 · Workflow</p>
          <h2
            className="mt-3 font-medium tracking-[-0.03em] text-current"
            style={{ fontSize: 'clamp(2rem, 3.6vw, 3rem)', lineHeight: 1.08 }}
          >
            One link handles selection, PDF, and your sheet.
          </h2>
        </div>
        <div className="lg:col-span-5">
          <p className="max-w-[44ch] text-[15px] leading-[1.6] opacity-75">
            Stop decoding half-cut WhatsApp messages or 40-page PDF menus. Every
            step enforces your rules before the buyer hits send.
          </p>
        </div>
      </StaggerBlock>

      {/* 12-Column Asymmetric Bento Proof */}
      <div className="mt-14 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Card 1: 7 columns — Interactive Course-Cap Rule Builder */}
        <StaggerBlock delay={0.05} className="lg:col-span-7">
          <GlassCard3D
            tone="light"
            maxTilt={4}
            className="h-full rounded-[24px] p-6 sm:p-8 text-[#0F172A]"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="ms-mono text-[11px] text-[#64748B]">01 · Course rules</p>
                <h3 className="mt-2 text-[22px] font-semibold tracking-[-0.02em] text-[#0F172A]">
                  Enforce dish caps per course
                </h3>
                <p className="mt-1.5 max-w-[48ch] text-[14px] leading-[1.55] text-[#475569]">
                  Try picking items below. Buyers see their remaining slots live
                  and cannot over-pick without your extra-dish surcharge.
                </p>
              </div>
              <span
                className={`ms-mono rounded-[10px] border px-3 py-1.5 text-[12px] font-medium shrink-0 transition-colors ${
                  selected.length >= cap
                    ? 'border-[#1D4ED8]/30 bg-[#EFF6FF] text-[#1D4ED8]'
                    : 'border-[#0F172A]/10 bg-[#F8FAFC] text-[#334155]'
                }`}
              >
                {selected.length} / {cap} mains
              </span>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {CAP_DEMO_ITEMS.map((item) => {
                const isOn = selected.includes(item.id);
                const locked = !isOn && selected.length >= cap;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={locked}
                    onClick={() => toggle(item.id)}
                    className={`flex items-center justify-between rounded-[12px] border px-4 py-3 text-left text-[13.5px] transition-colors ${
                      isOn
                        ? 'border-[#1D4ED8]/40 bg-[#EFF6FF]/70 font-medium text-[#0F172A] cursor-pointer'
                        : locked
                          ? 'border-[#0F172A]/6 bg-[#F8FAFC] text-[#94A3B8] cursor-not-allowed'
                          : 'border-[#0F172A]/10 bg-white/80 text-[#334155] hover:border-[#0F172A]/25 cursor-pointer'
                    }`}
                  >
                    <span>{item.name}</span>
                    <span
                      className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[5px] border ${
                        isOn
                          ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white'
                          : 'border-[#CBD5E1]'
                      }`}
                    >
                      {isOn && <Check className="h-2.5 w-2.5" strokeWidth={2.5} />}
                    </span>
                  </button>
                );
              })}
            </div>
          </GlassCard3D>
        </StaggerBlock>

        {/* Card 2: 5 columns — Branded English PDF & Short WhatsApp Code */}
        <StaggerBlock delay={0.12} className="lg:col-span-5">
          <GlassCard3D
            tone="light"
            maxTilt={5}
            className="h-full rounded-[24px] p-6 sm:p-8 text-[#0F172A]"
          >
            <p className="ms-mono text-[11px] text-[#64748B]">02 · Zero truncation</p>
            <h3 className="mt-2 text-[22px] font-semibold tracking-[-0.02em] text-[#0F172A]">
              Branded PDF + short code
            </h3>
            <p className="mt-1.5 text-[14px] leading-[1.55] text-[#475569]">
              Instead of a cut-off WhatsApp wall, buyers download a clean
              English PDF and send one short code.
            </p>

            {/* Crisp miniature A4 PDF replica */}
            <div className="mt-6 rounded-[14px] border border-[#CBD5E1] bg-white p-4 shadow-xs">
              <div className="border border-[#E2E8F0] p-3.5 space-y-3">
                <div className="flex items-start justify-between border-b border-[#E2E8F0] pb-2.5">
                  <div>
                    <p className="text-[12px] font-semibold tracking-wide text-[#0F172A]">
                      GOPAL CATERERS
                    </p>
                    <p className="text-[10px] text-[#64748B]">Wedding · 13 Dec 2026</p>
                  </div>
                  <span className="ms-mono rounded bg-[#F1F5F9] px-2 py-0.5 text-[10px] font-medium text-[#0F172A]">
                    MS-4821
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[10px] text-[#475569]">
                  <div>
                    <p className="text-[#94A3B8]">Guests</p>
                    <p className="ms-mono font-medium text-[#0F172A]">600</p>
                  </div>
                  <div>
                    <p className="text-[#94A3B8]">Items</p>
                    <p className="ms-mono font-medium text-[#0F172A]">42 dishes</p>
                  </div>
                </div>

                <div className="space-y-1 text-[10px] text-[#334155]">
                  <p className="font-semibold text-[#0F172A]">Main Course Veg</p>
                  <p>Dal Makhani · Kadai Paneer · Matar Paneer</p>
                </div>
              </div>
            </div>

            <div className="mt-3 rounded-[12px] border border-[#0F172A]/8 bg-[#F8FAFC] px-3.5 py-2.5 text-[12px] text-[#334155]">
              “I have selected the menu. Code:{' '}
              <span className="ms-mono font-medium text-[#1D4ED8]">MS-4821</span>”
            </div>
          </GlassCard3D>
        </StaggerBlock>

        {/* Card 3: 12 columns — Auto-sync Google Sheet & /:slug/manage inbox */}
        <StaggerBlock delay={0.18} className="lg:col-span-12">
          <div className="ms-glass-light grid grid-cols-1 gap-8 rounded-[24px] p-6 sm:p-8 lg:grid-cols-12 lg:items-center text-[#0F172A]">
            <div className="lg:col-span-4 space-y-2.5">
              <p className="ms-mono text-[11px] text-[#64748B]">03 · Instant records</p>
              <h3 className="text-[22px] font-semibold tracking-[-0.02em] text-[#0F172A]">
                Google Sheet &amp; portal inbox
              </h3>
              <p className="text-[14px] leading-[1.55] text-[#475569]">
                Every WhatsApp submission writes a structured row to your own
                Google Sheet and lands inside your{' '}
                <span className="ms-mono text-[13px] text-[#0F172A]">/manage</span>{' '}
                Slips tab for 1-click PDF downloads.
              </p>
            </div>

            <div className="lg:col-span-8 overflow-x-auto">
              <div className="min-w-[520px] overflow-hidden rounded-[14px] border border-[#E2E8F0] bg-white">
                <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2 text-[11px] text-[#64748B]">
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#334155]">
                    <FileSpreadsheet className="h-3.5 w-3.5 text-[#1D4ED8]" strokeWidth={1.6} />
                    <span>Enquiries Sheet</span>
                  </span>
                  <span className="ms-mono">Synced on send</span>
                </div>
                <table className="w-full text-left text-[12px]">
                  <thead>
                    <tr className="border-b border-[#F1F5F9] text-[11px] text-[#64748B]">
                      <th className="px-4 py-2.5 font-medium">Code</th>
                      <th className="px-4 py-2.5 font-medium">Event date</th>
                      <th className="px-4 py-2.5 font-medium">Occasion</th>
                      <th className="px-4 py-2.5 font-medium text-right">Guests</th>
                      <th className="px-4 py-2.5 font-medium text-right">Estimate</th>
                    </tr>
                  </thead>
                  <tbody className="ms-mono divide-y divide-[#F1F5F9] text-[#0F172A]">
                    <tr>
                      <td className="px-4 py-2.5 text-[#1D4ED8]">MS-4821</td>
                      <td className="px-4 py-2.5">13 Dec 2026</td>
                      <td className="px-4 py-2.5 font-sans">Wedding Dinner</td>
                      <td className="px-4 py-2.5 text-right">600</td>
                      <td className="px-4 py-2.5 text-right">₹4,80,000</td>
                    </tr>
                    <tr className="text-[#475569]">
                      <td className="px-4 py-2.5">MS-4790</td>
                      <td className="px-4 py-2.5">09 Dec 2026</td>
                      <td className="px-4 py-2.5 font-sans">Haldi Lunch</td>
                      <td className="px-4 py-2.5 text-right">180</td>
                      <td className="px-4 py-2.5 text-right">₹1,17,000</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </StaggerBlock>
      </div>
    </section>
  );
}
