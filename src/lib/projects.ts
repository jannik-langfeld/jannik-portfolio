import { getCollection } from 'astro:content';

/** All projects in display order. Drafts are listed (marked) until real content arrives. */
export async function getProjects() {
  const all = await getCollection('projects');
  return all.sort((a, b) => a.data.order - b.data.order);
}
