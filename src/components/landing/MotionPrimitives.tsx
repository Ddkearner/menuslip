import { useRef, useState, type ReactNode } from 'react';
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'motion/react';

export const EDITORIAL_EASE = [0.16, 1, 0.3, 1] as const;

interface LetterRevealProps {
  text: string;
  className?: string;
  delay?: number;
  charStagger?: number;
  as?: 'h1' | 'h2' | 'p';
}

export function LetterReveal({
  text,
  className = '',
  delay = 0.08,
  charStagger = 0.022,
  as = 'h1',
}: LetterRevealProps) {
  const prefersReduced = useReducedMotion();
  const words = text.split(' ');
  const Tag = as;

  if (prefersReduced) {
    return <Tag className={className}>{text}</Tag>;
  }

  let runningIndex = 0;

  return (
    <Tag className={className} aria-label={text}>
      {words.map((word, wIdx) => (
        <span
          key={`${word}-${wIdx}`}
          className="inline-flex whitespace-nowrap align-top"
          aria-hidden="true"
        >
          {word.split('').map((ch, cIdx) => {
            const idx = runningIndex++;
            return (
              <span
                key={`${ch}-${cIdx}`}
                className="inline-block overflow-hidden py-[0.06em] -my-[0.06em]"
              >
                <motion.span
                  className="inline-block will-change-transform"
                  initial={{ y: '108%', opacity: 0 }}
                  animate={{ y: '0%', opacity: 1 }}
                  transition={{
                    duration: 0.62,
                    delay: delay + idx * charStagger,
                    ease: EDITORIAL_EASE,
                  }}
                >
                  {ch}
                </motion.span>
              </span>
            );
          })}
          {wIdx < words.length - 1 ? <span className="inline-block w-[0.26em]" /> : null}
        </span>
      ))}
    </Tag>
  );
}

interface MagneticButtonProps {
  children: ReactNode;
  href?: string;
  type?: 'button' | 'submit';
  disabled?: boolean;
  onClick?: () => void;
  className?: string;
  strength?: number;
}

export function MagneticButton({
  children,
  href,
  type = 'button',
  disabled = false,
  onClick,
  className = '',
  strength = 0.24,
}: MagneticButtonProps) {
  const ref = useRef<HTMLElement | null>(null);
  const prefersReduced = useReducedMotion();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 320, damping: 24, mass: 0.4 });
  const sy = useSpring(y, { stiffness: 320, damping: 24, mass: 0.4 });

  const handleMove = (e: React.PointerEvent) => {
    if (prefersReduced || disabled || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    x.set(Math.max(-8, Math.min(8, dx * strength)));
    y.set(Math.max(-6, Math.min(6, dy * strength)));
  };

  const handleLeave = () => {
    x.set(0);
    y.set(0);
  };

  const sharedMotionProps = {
    style: { x: sx, y: sy },
    whileTap: disabled ? undefined : { scale: 0.96 },
    transition: { duration: 0.16, ease: EDITORIAL_EASE },
    onPointerMove: handleMove,
    onPointerLeave: handleLeave,
    className: `ms-btn-sheen ${className}`,
  };

  if (href) {
    return (
      <motion.a
        ref={ref as React.RefObject<HTMLAnchorElement>}
        href={href}
        {...sharedMotionProps}
      >
        {children}
      </motion.a>
    );
  }

  return (
    <motion.button
      ref={ref as React.RefObject<HTMLButtonElement>}
      type={type}
      disabled={disabled}
      onClick={onClick}
      {...sharedMotionProps}
    >
      {children}
    </motion.button>
  );
}

interface GlassCard3DProps {
  children: ReactNode;
  className?: string;
  tone?: 'dark' | 'light';
  maxTilt?: number;
}

export function GlassCard3D({
  children,
  className = '',
  tone = 'dark',
  maxTilt = 7,
}: GlassCard3DProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const prefersReduced = useReducedMotion();
  const [glare, setGlare] = useState({ x: 50, y: 24, active: false });

  const rotX = useMotionValue(0);
  const rotY = useMotionValue(0);
  const sRotX = useSpring(rotX, { stiffness: 220, damping: 24, mass: 0.6 });
  const sRotY = useSpring(rotY, { stiffness: 220, damping: 24, mass: 0.6 });

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (prefersReduced || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    rotX.set((0.5 - py) * maxTilt * 2);
    rotY.set((px - 0.5) * maxTilt * 2);
    setGlare({ x: px * 100, y: py * 100, active: true });
  };

  const handleLeave = () => {
    rotX.set(0);
    rotY.set(0);
    setGlare((prev) => ({ ...prev, active: false }));
  };

  return (
    <div style={{ perspective: '1150px' }} className="w-full">
      <motion.div
        ref={cardRef}
        onPointerMove={handleMove}
        onPointerLeave={handleLeave}
        style={{
          rotateX: sRotX,
          rotateY: sRotY,
          transformStyle: 'preserve-3d',
        }}
        className={`relative overflow-hidden ${
          tone === 'dark' ? 'ms-glass-dark' : 'ms-glass-light'
        } ${className}`}
      >
        {/* Dynamic specular rim light tracking cursor */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-300"
          style={{
            opacity: glare.active ? 1 : 0.25,
            background:
              tone === 'dark'
                ? `radial-gradient(420px circle at ${glare.x}% ${glare.y}%, rgba(255,255,255,0.16), rgba(139,142,247,0.06) 42%, transparent 72%)`
                : `radial-gradient(420px circle at ${glare.x}% ${glare.y}%, rgba(255,255,255,0.65), rgba(37,99,235,0.05) 45%, transparent 74%)`,
          }}
        />
        <div className="relative z-10">{children}</div>
      </motion.div>
    </div>
  );
}

interface StaggerBlockProps {
  children: ReactNode;
  className?: string;
  delay?: number;
}

export function StaggerBlock({
  children,
  className = '',
  delay = 0,
}: StaggerBlockProps) {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.16 }}
      transition={{ duration: 0.65, delay, ease: EDITORIAL_EASE }}
    >
      {children}
    </motion.div>
  );
}
