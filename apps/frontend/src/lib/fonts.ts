import type { CustomFontItem } from './custom-fonts-api';

export type FontCategory = 'all' | 'script' | 'serif' | 'sans' | 'display' | 'mono';

export interface FontDefinition {
  name: string;
  category: 'script' | 'serif' | 'sans' | 'display' | 'mono';
  isCustom?: boolean;
  id?: string;
}

export const FONT_CATEGORIES: { id: FontCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'script', label: 'Script / Calligraphy' },
  { id: 'serif', label: 'Serif (Classic)' },
  { id: 'sans', label: 'Sans-Serif (Modern)' },
  { id: 'display', label: 'Display' },
  { id: 'mono', label: 'Monospace' },
];

export const BUILTIN_FONTS: FontDefinition[] = [
  // ==========================================
  // Script & Calligraphy (35 fonts for memorial stationery)
  // ==========================================
  { name: 'Great Vibes', category: 'script' },
  { name: 'Alex Brush', category: 'script' },
  { name: 'Pinyon Script', category: 'script' },
  { name: 'Allura', category: 'script' },
  { name: 'Parisienne', category: 'script' },
  { name: 'Petit Formal Script', category: 'script' },
  { name: 'Italianno', category: 'script' },
  { name: 'Tangerine', category: 'script' },
  { name: 'Sacramento', category: 'script' },
  { name: 'Marck Script', category: 'script' },
  { name: 'Monsieur La Doulaise', category: 'script' },
  { name: 'Mrs Saint Delafield', category: 'script' },
  { name: 'Herr Von Muellerhoff', category: 'script' },
  { name: 'Ruthie', category: 'script' },
  { name: 'Rochester', category: 'script' },
  { name: 'Playball', category: 'script' },
  { name: 'Luxurious Script', category: 'script' },
  { name: 'Birthstone', category: 'script' },
  { name: 'Corinthia', category: 'script' },
  { name: 'Mea Culpa', category: 'script' },
  { name: 'Lovers Quarrel', category: 'script' },
  { name: 'Qwigley', category: 'script' },
  { name: 'Rouge Script', category: 'script' },
  { name: 'WindSong', category: 'script' },
  { name: 'Updock', category: 'script' },
  { name: 'Charm', category: 'script' },
  { name: 'MonteCarlo', category: 'script' },
  { name: 'Dancing Script', category: 'script' },
  { name: 'Satisfy', category: 'script' },
  { name: 'Caveat', category: 'script' },
  { name: 'Pacifico', category: 'script' },
  { name: 'Shadows Into Light', category: 'script' },
  { name: 'Kaushan Script', category: 'script' },
  { name: 'Courgette', category: 'script' },
  { name: 'Homemade Apple', category: 'script' },

  // ==========================================
  // Classic Memorial Serif (16 fonts)
  // ==========================================
  { name: 'Cinzel', category: 'serif' },
  { name: 'Cinzel Decorative', category: 'serif' },
  { name: 'Cormorant Garamond', category: 'serif' },
  { name: 'Playfair Display', category: 'serif' },
  { name: 'EB Garamond', category: 'serif' },
  { name: 'Lora', category: 'serif' },
  { name: 'Merriweather', category: 'serif' },
  { name: 'Libre Baskerville', category: 'serif' },
  { name: 'Bodoni Moda', category: 'serif' },
  { name: 'Prata', category: 'serif' },
  { name: 'Marcellus', category: 'serif' },
  { name: 'Castoro', category: 'serif' },
  { name: 'PT Serif', category: 'serif' },
  { name: 'Crimson Text', category: 'serif' },
  { name: 'DM Serif Display', category: 'serif' },
  { name: 'Cardo', category: 'serif' },

  // ==========================================
  // Clean Contemporary Sans-Serif (15 fonts)
  // ==========================================
  { name: 'Outfit', category: 'sans' },
  { name: 'Inter', category: 'sans' },
  { name: 'Montserrat', category: 'sans' },
  { name: 'Poppins', category: 'sans' },
  { name: 'Open Sans', category: 'sans' },
  { name: 'Lato', category: 'sans' },
  { name: 'Raleway', category: 'sans' },
  { name: 'Nunito', category: 'sans' },
  { name: 'Work Sans', category: 'sans' },
  { name: 'Mulish', category: 'sans' },
  { name: 'Manrope', category: 'sans' },
  { name: 'Urbanist', category: 'sans' },
  { name: 'Lexend', category: 'sans' },
  { name: 'Quicksand', category: 'sans' },
  { name: 'Roboto', category: 'sans' },

  // ==========================================
  // Display & Monospace (12 fonts)
  // ==========================================
  { name: 'Oswald', category: 'display' },
  { name: 'Abril Fatface', category: 'display' },
  { name: 'Lobster', category: 'display' },
  { name: 'Righteous', category: 'display' },
  { name: 'Alfa Slab One', category: 'display' },
  { name: 'Special Elite', category: 'display' },
  { name: 'Fira Code', category: 'mono' },
  { name: 'Source Code Pro', category: 'mono' },
  { name: 'Courier Prime', category: 'mono' },
  { name: 'JetBrains Mono', category: 'mono' },
  { name: 'Roboto Mono', category: 'mono' },
  { name: 'Inconsolata', category: 'mono' },
];

/**
 * Merge built-in fonts with dynamic custom fonts from the backend,
 * deduplicating case-insensitively and placing custom fonts near the top.
 */
export function combineFonts(
  builtin: FontDefinition[] = BUILTIN_FONTS,
  custom: CustomFontItem[] = [],
): FontDefinition[] {
  const existingNames = new Set(builtin.map((f) => f.name.toLowerCase()));
  const formattedCustom: FontDefinition[] = [];

  for (const c of custom) {
    if (c?.name && !existingNames.has(c.name.toLowerCase())) {
      existingNames.add(c.name.toLowerCase());
      formattedCustom.push({
        name: c.name,
        category: c.category || 'script',
        isCustom: true,
        id: c._id,
      });
    }
  }

  return [...formattedCustom, ...builtin];
}

/**
 * Loads font previews in batches into document.head so the font dropdown
 * renders every font styled with its own typeface without exceeding URL limits.
 */
export function loadFontPreviews(fonts: FontDefinition[]): void {
  if (typeof document === 'undefined' || !fonts.length) return;

  const CHUNK_SIZE = 25;
  const chunks: FontDefinition[][] = [];
  for (let i = 0; i < fonts.length; i += CHUNK_SIZE) {
    chunks.push(fonts.slice(i, i + CHUNK_SIZE));
  }

  chunks.forEach((chunk, index) => {
    const linkId = `google-fonts-preview-batch-${index}`;
    if (document.getElementById(linkId)) return;

    const families = chunk
      .map((f) => f.name.trim().replace(/\s+/g, '+'))
      .join('&family=');

    const link = document.createElement('link');
    link.id = linkId;
    link.rel = 'stylesheet';
    link.href = `https://fonts.googleapis.com/css2?family=${families}&display=swap`;
    document.head.appendChild(link);
  });
}
