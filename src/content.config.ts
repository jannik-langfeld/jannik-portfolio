import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

/** Every user-facing string exists in both languages. */
const text = z.object({ de: z.string(), en: z.string() });

/**
 * Where a technical value comes from. Nothing is shown as fact without a source.
 * measured = Jannik measured it · datasheet = manufacturer data · estimated = derived, labelled as such
 */
const spec = z.object({
  label: text,
  value: z.string(),
  unit: z.string().optional(),
  source: z.enum(['measured', 'datasheet', 'estimated']),
  evidence: z.array(z.string()).default([]), // media ids from media/index/media.json
});

/** Reusable story building blocks. Add a type here + a component in src/components/chapters/. */
const chapter = z.discriminatedUnion('type', [
  z.object({ type: z.literal('text'), title: text, body: text }),
  z.object({ type: z.literal('specs'), title: text }),
  z.object({
    type: z.literal('schematic'),
    title: text,
    disclaimer: text,
    stages: z.array(z.object({ tag: z.string(), title: text, body: text })).min(1),
  }),
]);

const projects = defineCollection({
  loader: glob({ pattern: '*/project.yaml', base: './content/projects', generateId: ({ entry }) => entry.split('/')[0] }),
  schema: z.object({
    order: z.number(),
    status: z.enum(['draft', 'published']),
    title: z.string(),
    category: text,
    tagline: text,
    summary: text,
    technologies: z.array(z.string()).default([]),
    specs: z.array(spec).default([]),
    chapters: z.array(chapter).default([]),
  }),
});

export const collections = { projects };
