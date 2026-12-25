import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { hasExamples } from './lib/examples';

/** Every user-facing string exists in both languages. Strict: an unquoted comma in `{ de: a, b, en: c }` would otherwise cut the text off silently. */
const text = z.strictObject({ de: z.string(), en: z.string() });

/**
 * Where a technical value comes from. Nothing is shown as fact without a source.
 * measured = Jannik measured it · datasheet = manufacturer data · design = from Jannik's own build plan or code, not measured
 * estimated = derived, labelled as such
 * example = made-up placeholder, always labelled on the page and rejected once a project is published
 */
const spec = z.object({
  label: text,
  value: z.union([z.string(), text]),
  unit: z.string().optional(),
  source: z.enum(['measured', 'datasheet', 'design', 'estimated', 'example']),
  evidence: z.array(z.string()).default([]), // media ids from media/index/media.json
});

/** true = placeholder content, shown with a visible "example" label. Remove once Jannik has confirmed the content. */
const example = z.boolean().default(false);

/** Reusable story building blocks. Add a type here + a component in src/components/chapters/. */
const chapter = z.discriminatedUnion('type', [
  z.object({ type: z.literal('text'), title: text, body: text, example }),
  z.object({ type: z.literal('specs'), title: text }),
  z.object({
    type: z.literal('schematic'),
    title: text,
    disclaimer: text,
    stages: z.array(z.object({ tag: z.string(), title: text, body: text })).min(1),
  }),
  /** Clickable demo from src/components/demos/. example: true = made-up simulation, false = runs the project's original code. */
  z.object({
    type: z.literal('demo'),
    demo: z.enum(['pour', 'smart-raufe', 'robot', 'dashboard', 'co-driver', 'wordclock', 'boat', 'tramboard', 'garage']),
    title: text,
    intro: text,
    example,
  }),
  /** Clickable block diagram on a grid of 3 columns. */
  z.object({
    type: z.literal('system'),
    title: text,
    intro: text,
    example,
    nodes: z.array(z.object({ id: z.string(), col: z.number().int().min(1).max(3), row: z.number().int().min(1), label: text, body: text })).min(2),
    links: z.array(z.tuple([z.string(), z.string()])),
  }).refine((c) => c.links.flat().every((id) => c.nodes.some((n) => n.id === id)), 'system: link points to an unknown node'),
  z.object({
    type: z.literal('steps'),
    title: text,
    example,
    steps: z.array(z.object({ title: text, body: text })).min(1),
  }),
  /** Empty frames that say which photo or video belongs there. */
  z.object({ type: z.literal('gallery'), title: text, slots: z.array(text).min(1) }),
]);

const projects = defineCollection({
  loader: glob({ pattern: '*/project.yaml', base: './content/projects', generateId: ({ entry }) => entry.split('/')[0] }),
  schema: z.object({
    order: z.number(),
    status: z.enum(['draft', 'published']),
    title: z.string(),
    category: text,
    tagline: text,
    /** Project colours, provisional until real photos are reviewed (docs/vision.md). */
    theme: z.object({ accent: z.string(), data: z.string(), glow: z.string() }).optional(),
    summary: text,
    technologies: z.array(z.string()).default([]),
    specs: z.array(spec).default([]),
    chapters: z.array(chapter).default([]),
  }).refine((p) => p.status !== 'published' || !hasExamples(p), 'A published project must not contain example content'),
});

export const collections = { projects };
