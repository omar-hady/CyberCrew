import { getCollection, type CollectionEntry } from "astro:content";

export type Resource = CollectionEntry<"resources">;
export type ResourceMaterial = Resource["data"]["materials"][number];

/** Prefer content-layer id; fall back to filename if HMR ever yields a partial entry. */
export function resourceSlug(resource: Resource) {
  if (resource.id) return resource.id;
  const file = resource.filePath?.split("/").pop();
  return file?.replace(/\.(md|mdx)$/i, "") ?? "";
}

export function resourceHref(resource: Resource) {
  const slug = resourceSlug(resource);
  return slug ? `/library/${slug}` : "/library";
}

export async function getPublishedResources() {
  const all = await getCollection("resources");
  return all
    .filter((r) => r.data.published && resourceSlug(r))
    .sort((a, b) => {
      if (a.data.order !== b.data.order) return a.data.order - b.data.order;
      return b.data.pubDate.valueOf() - a.data.pubDate.valueOf();
    });
}

export async function getFeaturedResources(limit = 4) {
  const resources = await getPublishedResources();
  return resources.filter((r) => r.data.featured).slice(0, limit);
}

export async function getResourcesByTrack(track: string) {
  const resources = await getPublishedResources();
  return resources.filter((r) => r.data.track === track);
}

export function resourceAction(resource: Resource) {
  if (resource.data.file) {
    return { href: resource.data.file, label: "Download", external: false };
  }
  if (resource.data.url) {
    return { href: resource.data.url, label: "Open resource", external: true };
  }
  return null;
}

export const difficultyLabel: Record<string, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
};

export const typeLabel: Record<string, string> = {
  video: "Video Session",
  course: "Course",
  article: "Article",
  lab: "Lab",
  download: "Download",
  pdf: "PDF",
  documentation: "Documentation",
  external: "External",
  cheatsheet: "Cheatsheet",
  session: "Session",
};

export const materialTypeLabel: Record<string, string> = {
  pdf: "PDF",
  presentation: "Presentation",
  cheatsheet: "Cheat Sheet",
  "source-code": "Source Code",
  scripts: "Scripts",
  "lab-files": "Lab Files",
  "external-docs": "External Docs",
  other: "Other",
};

export function isVideoResource(resource: Resource) {
  return resource.data.type === "video";
}

export function isCourseResource(resource: Resource) {
  return resource.data.type === "course";
}

export function sortedMaterials(resource: Resource): ResourceMaterial[] {
  return [...resource.data.materials].sort((a, b) => a.order - b.order);
}

export function materialAction(material: ResourceMaterial) {
  if (material.file) {
    return { href: material.file, label: "Download", external: false };
  }
  if (material.url) {
    return { href: material.url, label: "Open", external: true };
  }
  return null;
}

/** Resolve published resources by slug, preserving request order and dropping misses. */
export async function resolveResourcesBySlugs(
  slugs: string[],
): Promise<Resource[]> {
  if (!slugs.length) return [];
  const published = await getPublishedResources();
  const byId = new Map(published.map((r) => [resourceSlug(r), r]));
  const out: Resource[] = [];
  for (const slug of slugs) {
    const hit = byId.get(slug);
    if (hit) out.push(hit);
  }
  return out;
}

export async function resolveRelatedSessions(
  resource: Resource,
): Promise<Resource[]> {
  return resolveResourcesBySlugs(resource.data.relatedSessions);
}

export async function resolveSeriesParts(
  resource: Resource,
): Promise<Resource[]> {
  const parts = await resolveResourcesBySlugs(resource.data.seriesParts);
  return parts.sort((a, b) => {
    const pa = a.data.partNumber ?? a.data.order;
    const pb = b.data.partNumber ?? b.data.order;
    if (pa !== pb) return pa - pb;
    return a.data.title.localeCompare(b.data.title);
  });
}

export async function resolvePartNav(resource: Resource): Promise<{
  previous: Resource | null;
  next: Resource | null;
  series: Resource | null;
  siblings: Resource[];
}> {
  const [previousList, nextList, seriesList] = await Promise.all([
    resource.data.previousPart
      ? resolveResourcesBySlugs([resource.data.previousPart])
      : Promise.resolve([]),
    resource.data.nextPart
      ? resolveResourcesBySlugs([resource.data.nextPart])
      : Promise.resolve([]),
    resource.data.series
      ? resolveResourcesBySlugs([resource.data.series])
      : Promise.resolve([]),
  ]);

  const series = seriesList[0] ?? null;
  const siblings = series ? await resolveSeriesParts(series) : [];

  return {
    previous: previousList[0] ?? null,
    next: nextList[0] ?? null,
    series,
    siblings,
  };
}

/**
 * Display labels for resource.track tags, derived from Learning Path titles
 * so newly created CMS paths appear in the library without code changes.
 */
export async function getTrackLabels(): Promise<Record<string, string>> {
  const tracks = await getCollection("tracks");
  const labels: Record<string, string> = { general: "General" };

  for (const track of tracks.sort((a, b) => a.data.order - b.data.order)) {
    labels[track.id] = track.data.title;
  }

  return labels;
}

export function resolveTrackLabel(
  trackId: string,
  labels: Record<string, string>,
): string {
  return labels[trackId] ?? trackId;
}

/** Prefer session duration, then videoDuration field. */
export function resourceDuration(resource: Resource): string | undefined {
  return resource.data.duration ?? resource.data.videoDuration;
}
