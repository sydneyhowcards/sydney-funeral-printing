const SYSTEM_FONTS = new Set([
  "arial",
  "arial black",
  "helvetica",
  "times new roman",
  "times",
  "courier new",
  "courier",
  "verdana",
  "georgia",
  "palatino",
  "garamond",
  "bookman",
  "comic sans ms",
  "trebuchet ms",
  "impact",
  "sans-serif",
  "serif",
  "monospace",
  "cursive",
  "fantasy",
  "system-ui",
]);

export function isSystemFont(family: string): boolean {
  if (!family) return true;
  const normalized = family.trim().toLowerCase().replace(/^['"]|['"]$/g, "");
  return SYSTEM_FONTS.has(normalized);
}

export function extractFontsFromDesign(pages: any[]): Set<string> {
  const fonts = new Set<string>();
  if (!pages || !Array.isArray(pages)) return fonts;

  const inspectObjects = (objects: any[]) => {
    if (!objects || !Array.isArray(objects)) return;
    for (const obj of objects) {
      if (obj.fontFamily && typeof obj.fontFamily === "string") {
        const clean = obj.fontFamily.trim().replace(/^['"]|['"]$/g, "");
        if (clean && !isSystemFont(clean)) {
          fonts.add(clean);
        }
      }
      if (obj.objects) {
        inspectObjects(obj.objects);
      }
      if (obj._objects) {
        inspectObjects(obj._objects);
      }
    }
  };

  for (const page of pages) {
    if (page?.canvasData?.objects) {
      inspectObjects(page.canvasData.objects);
    }
    if (page?.elements && Array.isArray(page.elements)) {
      for (const el of page.elements) {
        if (el?.fontFamily && typeof el.fontFamily === "string") {
          const clean = el.fontFamily.trim().replace(/^['"]|['"]$/g, "");
          if (clean && !isSystemFont(clean)) {
            fonts.add(clean);
          }
        }
      }
    }
  }

  return fonts;
}

/** How long an editor page waits for its fonts before it is shown anyway. They are redrawn when they arrive. */
const SCREEN_WAIT_MS = 4000;

const cleanName = (family: string) => family.trim().replace(/^['"]|['"]$/g, "");

/** Fonts being fetched, or already here. One that fails is dropped, so the next request tries again. */
const fontLoads = new Map<string, { started: number; loaded: Promise<boolean> }>();

const addStylesheet = (id: string, href: string) =>
  new Promise<boolean>((resolve) => {
    document.getElementById(id)?.remove();
    const link = document.createElement("link");
    link.id = id;
    link.rel = "stylesheet";
    link.href = href;
    link.addEventListener("load", () => resolve(true));
    link.addEventListener("error", () => { link.remove(); resolve(false); });
    document.head.appendChild(link);
  });

async function fetchFont(family: string): Promise<boolean> {
  const id = `google-font-${family.toLowerCase().replace(/[^a-z0-9_-]/g, "-")}`;
  const name = encodeURIComponent(family).replace(/%20/g, "+");
  const google = `https://fonts.googleapis.com/css2?family=${name}`;
  const all = ":ital,wght@0,300;0,400;0,600;0,700;0,900;1,300;1,400;1,600;1,700;1,900";
  if (!(await addStylesheet(id, `${google}${all}&display=swap`)) && !(await addStylesheet(id, `${google}&display=swap`))) return false;
  if (!("fonts" in document)) return true;
  try {
    const [regular] = await Promise.all([
      document.fonts.load(`16px "${family}"`),
      // Some fonts have no bold or italic: those may fail without spoiling the rest.
      ...["bold", "italic", "italic bold"].map((style) => document.fonts.load(`${style} 16px "${family}"`).catch(() => [])),
    ]);
    return regular.length > 0;
  } catch {
    return false;
  }
}

function startFont(family: string) {
  const key = family.toLowerCase();
  let load = fontLoads.get(key);
  if (!load) {
    const loaded = fetchFont(family).then((ok) => {
      if (!ok) fontLoads.delete(key);
      return ok;
    });
    load = { started: Date.now(), loaded };
    fontLoads.set(key, load);
  }
  return load;
}

const within = (loaded: Promise<boolean>, ms: number) =>
  new Promise<boolean>((resolve) => {
    const timer = setTimeout(() => resolve(false), Math.max(0, ms));
    loaded.then((ok) => { clearTimeout(timer); resolve(ok); });
  });

/** Fetch a font and wait for it, but not for ever. True once it can be drawn with. */
export async function ensureFontLoaded(family: string, waitMs?: number): Promise<boolean> {
  if (typeof window === "undefined" || !family) return true;
  const name = cleanName(family);
  if (!name || isSystemFont(name)) return true;
  const { started, loaded } = startFont(name);
  // On screen, several parts of the page ask for the same font: they share one wait rather than queue up.
  return within(loaded, waitMs ?? started + SCREEN_WAIT_MS - Date.now());
}

/** Fetch every font a design uses. Returns the names of any that had not arrived in time. */
export async function preloadDesignFonts(pages: any[], waitMs?: number): Promise<string[]> {
  if (typeof window === "undefined" || !pages || !Array.isArray(pages)) return [];
  const fonts = Array.from(extractFontsFromDesign(pages));
  const arrived = await Promise.all(fonts.map((font) => ensureFontLoaded(font, waitMs)));
  return fonts.filter((_, i) => !arrived[i]);
}
