import type { SlipStyleVariant } from './themes';

const THEME_FONT_URLS: Partial<Record<SlipStyleVariant, { id: string; href: string }>> = {
  paper: {
    id: 'lora',
    href: 'https://fonts.googleapis.com/css2?family=Lora:wght@500;600&display=swap',
  },
  pastel: {
    id: 'lora',
    href: 'https://fonts.googleapis.com/css2?family=Lora:wght@500;600&display=swap',
  },
  noir: {
    id: 'playfair',
    href: 'https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,500;0,600;1,500;1,600&display=swap',
  },
  royal: {
    id: 'playfair',
    href: 'https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,500;0,600;1,500;1,600&display=swap',
  },
  olive: {
    id: 'playfair',
    href: 'https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,500;0,600;1,500;1,600&display=swap',
  },
  doodle: {
    id: 'fredoka',
    href: 'https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600&display=swap',
  },
  receipt: {
    id: 'ibm-plex-mono',
    href: 'https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&display=swap',
  },
  spring: {
    id: 'plus-jakarta',
    href: 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap',
  },
  summer: {
    id: 'dm-sans',
    href: 'https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&display=swap',
  },
  autumn: {
    id: 'outfit',
    href: 'https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700&display=swap',
  },
  winter: {
    id: 'nunito-sans',
    href: 'https://fonts.googleapis.com/css2?family=Nunito+Sans:wght@400;500;600;700&display=swap',
  },
};

export function ensureThemeFontLoaded(variant: SlipStyleVariant): void {
  if (typeof document === 'undefined') return;
  const spec = THEME_FONT_URLS[variant];
  if (!spec) return;

  const existing = document.head.querySelector(
    `link[data-menuslip-font="${spec.id}"]`
  );
  if (existing) return;

  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = spec.href;
  link.setAttribute('data-menuslip-font', spec.id);
  document.head.appendChild(link);
}
