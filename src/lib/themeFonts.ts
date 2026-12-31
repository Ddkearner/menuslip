import type { SlipStyleVariant } from './themes';

const THEME_FONT_URLS: Partial<Record<SlipStyleVariant, { id: string; href: string }>> = {
  apple: {
    id: 'plus-jakarta',
    href: 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap',
  },
  bento: {
    id: 'plus-jakarta',
    href: 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap',
  },
  material: {
    id: 'roboto',
    href: 'https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700&display=swap',
  },
  swiss: {
    id: 'inter',
    href: 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap',
  },
  fluent: {
    id: 'inter',
    href: 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap',
  },
  utility: {
    id: 'dm-sans',
    href: 'https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700&display=swap',
  },
  editorial: {
    id: 'newsreader',
    href: 'https://fonts.googleapis.com/css2?family=Newsreader:wght@500;600&family=Inter:wght@400;500;600&display=swap',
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
