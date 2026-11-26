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

const inFlightFontPromises = new Map<string, Promise<boolean>>();

export async function ensureFontLoaded(family: string): Promise<boolean> {
  if (typeof window === "undefined" || !family) return true;
  const cleanFamily = family.trim().replace(/^['"]|['"]$/g, "");
  if (!cleanFamily || isSystemFont(cleanFamily)) return true;

  const key = cleanFamily.toLowerCase();
  const existing = inFlightFontPromises.get(key);
  if (existing) {
    return existing;
  }

  const promise = (async () => {
    const linkId = `google-font-${key.replace(/[^a-z0-9_-]/g, "-")}`;
    let link = document.getElementById(linkId) as HTMLLinkElement | null;

    if (!link) {
      link = document.createElement("link");
      link.id = linkId;
      link.rel = "stylesheet";
      link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(cleanFamily).replace(/%20/g, "+")}:ital,wght@0,300;0,400;0,600;0,700;0,900;1,300;1,400;1,600;1,700;1,900&display=swap`;
      document.head.appendChild(link);
    }

    // Await stylesheet to be parsed into document.styleSheets
    await new Promise<void>((resolve) => {
      if (link && (link.sheet || (link as any).__loaded)) {
        resolve();
        return;
      }
      if (!link) {
        resolve();
        return;
      }

      let timeoutId: ReturnType<typeof setTimeout> | undefined;
      const done = () => {
        if (timeoutId !== undefined) {
          clearTimeout(timeoutId);
          timeoutId = undefined;
        }
        if (link) {
          (link as HTMLLinkElement & { __loaded?: boolean }).__loaded = true;
          link.removeEventListener("load", done);
          link.removeEventListener("error", done);
        }
        resolve();
      };

      link.addEventListener("load", done);
      link.addEventListener("error", done);
      timeoutId = setTimeout(done, 4000);
    });

    // Explicitly load font faces using Font Loading API
    if (typeof document !== "undefined" && "fonts" in document) {
      try {
        await Promise.allSettled([
          document.fonts.load(`16px "${cleanFamily}"`),
          document.fonts.load(`bold 16px "${cleanFamily}"`),
          document.fonts.load(`italic 16px "${cleanFamily}"`),
          document.fonts.load(`italic bold 16px "${cleanFamily}"`),
        ]);
        await document.fonts.ready;
      } catch (err) {
        console.warn(`[font-loader] Warning loading font faces for ${cleanFamily}:`, err);
      }
    }

    return true;
  })();

  inFlightFontPromises.set(key, promise);
  return promise;
}

export async function preloadDesignFonts(pages: any[]): Promise<void> {
  if (typeof window === "undefined" || !pages || !Array.isArray(pages)) return;
  const fonts = extractFontsFromDesign(pages);
  if (fonts.size === 0) return;

  await Promise.allSettled(Array.from(fonts).map((font) => ensureFontLoaded(font)));
  if (typeof document !== "undefined" && "fonts" in document) {
    try {
      await document.fonts.ready;
    } catch {}
  }
}
