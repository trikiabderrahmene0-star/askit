export type VisualStylePreference = "AUTO" | "SCHEMA" | "PHOTO";

export function sanitizeSvgToDataUrl(rawSvg: string): string | null {
  if (!rawSvg || typeof rawSvg !== "string") return null;
  const match = rawSvg.match(/<svg[\s\S]*?<\/svg>/i);
  if (!match) return null;

  let svg = match[0]
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/\son[a-z]+\s*=\s*["'][^"']*["']/gi, "")
    .replace(/javascript:/gi, "");

  if (!/xmlns\s*=/.test(svg)) {
    svg = svg.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"');
  }

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export async function searchWikimediaPhoto(query: string): Promise<string | null> {
  const cleanQuery = String(query || "").trim();
  if (!cleanQuery) return null;

  try {
    const url =
      "https://commons.wikimedia.org/w/api.php?action=query&generator=search" +
      `&gsrsearch=${encodeURIComponent(cleanQuery + " filetype:bitmap")}` +
      "&gsrnamespace=6&gsrlimit=5&prop=imageinfo&iiprop=url&iiurlwidth=900&format=json&origin=*";

    const res = await fetch(url, {
      headers: { "User-Agent": "AskitEduPlatform/1.0" },
    });
    if (!res.ok) return null;

    const data = await res.json();
    const pages = Object.values(data?.query?.pages || {}) as Array<{
      imageinfo?: Array<{ thumburl?: string; url?: string }>;
    }>;

    for (const page of pages) {
      const info = page.imageinfo?.[0];
      const candidate = info?.thumburl || info?.url;
      if (candidate && /\.(jpg|jpeg|png|webp)$/i.test(candidate)) {
        return candidate;
      }
    }
    return null;
  } catch {
    return null;
  }
}
