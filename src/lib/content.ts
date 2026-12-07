import { getCollection, getEntry, type CollectionEntry } from "astro:content";

export type Project = CollectionEntry<"projects">;

/** Project cards in the order set in the editor. */
export async function getProjects() {
  const all = await getCollection("projects");
  return all.sort((a, b) => a.data.order - b.data.order || a.data.title.localeCompare(b.data.title));
}

/** The note slug a project links to, from the path Pages CMS stores. */
export function noteSlug(path?: string | null) {
  return path ? path.split("/").pop()!.replace(/\.md$/, "") : undefined;
}

/** One of the editable pages (home, about, how-this-lab-works). */
export async function getPage(id: string) {
  const page = await getEntry("pages", id);
  if (!page) throw new Error(`Missing src/content/pages/${id}.md`);
  return page;
}

/** Turns [label](url) in a one-line field into links. Everything else is escaped. */
export function inlineLinks(text = "") {
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  return esc(text).replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, href) => `<a href="${href}">${label}</a>`);
}
