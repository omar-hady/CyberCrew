/** Valid YouTube video IDs are 11 characters: A–Z, a–z, 0–9, _, - */
const VIDEO_ID_RE = /^[\w-]{11}$/;

/**
 * Extract a YouTube video ID from common URL shapes.
 * Supports watch, youtu.be, shorts, and embed URLs.
 */
export function extractYouTubeId(raw: string | undefined | null): string | null {
  if (!raw || typeof raw !== "string") return null;
  const input = raw.trim();
  if (!input) return null;

  // Bare ID pasted by mistake
  if (VIDEO_ID_RE.test(input)) return input;

  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return null;
  }

  const host = url.hostname.replace(/^www\./, "").toLowerCase();

  if (host === "youtu.be") {
    const id = url.pathname.split("/").filter(Boolean)[0] ?? "";
    return VIDEO_ID_RE.test(id) ? id : null;
  }

  if (
    host === "youtube.com" ||
    host === "m.youtube.com" ||
    host === "music.youtube.com" ||
    host === "youtube-nocookie.com"
  ) {
    const v = url.searchParams.get("v");
    if (v && VIDEO_ID_RE.test(v)) return v;

    const parts = url.pathname.split("/").filter(Boolean);
    // /embed/ID, /shorts/ID, /live/ID, /v/ID
    if (
      parts.length >= 2 &&
      ["embed", "shorts", "live", "v"].includes(parts[0]!)
    ) {
      const id = parts[1]!;
      return VIDEO_ID_RE.test(id) ? id : null;
    }
  }

  return null;
}

/** Privacy-enhanced embed URL, or null if the source URL is invalid. */
export function youtubeEmbedUrl(raw: string | undefined | null): string | null {
  const id = extractYouTubeId(raw);
  if (!id) return null;
  return `https://www.youtube-nocookie.com/embed/${id}`;
}

/** Canonical watch URL for fallbacks / “open on YouTube”. */
export function youtubeWatchUrl(raw: string | undefined | null): string | null {
  const id = extractYouTubeId(raw);
  if (!id) return null;
  return `https://www.youtube.com/watch?v=${id}`;
}

export function isValidYouTubeUrl(raw: string | undefined | null): boolean {
  return extractYouTubeId(raw) !== null;
}
