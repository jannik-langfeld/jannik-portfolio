interface MaybeExample {
  specs: { source: string }[];
  chapters: { type: string; example?: boolean }[];
}

/** True if a project still shows placeholder content (labelled "example" on the page). */
export const hasExamples = (p: MaybeExample) =>
  p.specs.some((s) => s.source === 'example') || p.chapters.some((c) => c.example || c.type === 'gallery');
