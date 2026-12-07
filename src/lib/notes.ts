import { getCollection } from "astro:content";

const newestFirst = (a: { data: { date: Date } }, b: { data: { date: Date } }) =>
  b.data.date.valueOf() - a.data.date.valueOf();

/** Published notes, newest first, for lists and RSS. Drafts are included only when running `npm run dev`. */
export async function getNotes() {
  const all = await getCollection("notes", ({ data }) => import.meta.env.DEV || !data.draft);
  return all.sort(newestFirst);
}

/**
 * Every note, drafts included, for building pages. A draft gets its own page on the
 * live site so it can be read as it will look, but it is unlisted: not in any list,
 * not in RSS, and marked noindex. Anyone with the exact address can still open it.
 */
export async function getAllNotes() {
  const all = await getCollection("notes");
  return all.sort(newestFirst);
}

export function formatDate(d: Date) {
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

/** Published notes only, newest first, in every build (unlike getNotes, which shows drafts in dev). */
export async function getPublishedNotes() {
  const all = await getCollection("notes", ({ data }) => !data.draft);
  return all.sort(newestFirst);
}
