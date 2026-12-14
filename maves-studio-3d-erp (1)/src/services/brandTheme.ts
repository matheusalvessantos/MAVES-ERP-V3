export interface BrandColorPreset {
  id: string;
  label: string;
  hex: string;
}

export const MAVES_LOGO_URL = './assets/aistudio/image_a64b8d8f.png';

export const BRAND_COLOR_STORAGE_KEY = 'maves_brand_color_v1';
export const DEFAULT_BRAND_COLOR = '#F97316';

export const BRAND_COLOR_PRESETS: BrandColorPreset[] = [
  { id: 'orange', label: 'Laranja', hex: '#F97316' },
  { id: 'blue', label: 'Azul Maves', hex: '#2563EB' },
  { id: 'sky', label: 'Azul Celeste', hex: '#0284C7' },
  { id: 'indigo', label: 'Índigo', hex: '#4F46E5' },
  { id: 'emerald', label: 'Esmeralda', hex: '#059669' },
  { id: 'violet', label: 'Roxo', hex: '#7C3AED' },
  { id: 'rose', label: 'Carmesim', hex: '#E11D48' },
  { id: 'slate', label: 'Grafite', hex: '#475569' },
];

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const cleaned = hex.replace('#', '').trim();
  const full =
    cleaned.length === 3
      ? cleaned
          .split('')
          .map((c) => c + c)
          .join('')
      : cleaned;
  const num = parseInt(full, 16);
  if (Number.isNaN(num) || full.length !== 6) {
    return { r: 249, g: 115, b: 22 };
  }
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((c) => c.toString(16).padStart(2, '0'))
      .join('')
  );
}

function mixRgb(
  base: { r: number; g: number; b: number },
  target: { r: number; g: number; b: number },
  ratio: number
): string {
  return rgbToHex(
    base.r + (target.r - base.r) * ratio,
    base.g + (target.g - base.g) * ratio,
    base.b + (target.b - base.b) * ratio
  );
}

export function loadSavedBrandColor(): string {
  try {
    const saved = localStorage.getItem(BRAND_COLOR_STORAGE_KEY);
    if (saved && /^#[0-9a-fA-F]{6}$/.test(saved.trim())) {
      return saved.trim();
    }
  } catch {
    // ignore
  }
  return DEFAULT_BRAND_COLOR;
}

export function saveBrandColor(hex: string): void {
  try {
    localStorage.setItem(BRAND_COLOR_STORAGE_KEY, hex);
  } catch {
    // ignore
  }
}

export function applyBrandColorToDocument(hex: string, theme: 'light' | 'dark'): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const rgb = hexToRgb(hex);

  // Em modo escuro, suaviza tons muito escuros (como Grafite) para manter contraste de leitura
  const luminance = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
  const effectivePrimary =
    theme === 'dark' && luminance < 0.38
      ? mixRgb(rgb, { r: 248, g: 250, b: 252 }, 0.35)
      : hex;
  const effectiveRgb = hexToRgb(effectivePrimary);

  const hoverHex =
    theme === 'dark'
      ? mixRgb(effectiveRgb, { r: 255, g: 255, b: 255 }, 0.14)
      : mixRgb(effectiveRgb, { r: 0, g: 0, b: 0 }, 0.14);

  const softRgba =
    theme === 'dark'
      ? `rgba(${effectiveRgb.r}, ${effectiveRgb.g}, ${effectiveRgb.b}, 0.16)`
      : `rgba(${effectiveRgb.r}, ${effectiveRgb.g}, ${effectiveRgb.b}, 0.10)`;

  const borderRgba =
    theme === 'dark'
      ? `rgba(${effectiveRgb.r}, ${effectiveRgb.g}, ${effectiveRgb.b}, 0.38)`
      : `rgba(${effectiveRgb.r}, ${effectiveRgb.g}, ${effectiveRgb.b}, 0.30)`;

  root.style.setProperty('--brand-primary', effectivePrimary);
  root.style.setProperty('--brand-hover', hoverHex);
  root.style.setProperty('--brand-soft', softRgba);
  root.style.setProperty('--brand-border', borderRgba);
}
