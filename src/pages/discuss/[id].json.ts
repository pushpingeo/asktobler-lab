// The text Claude answers from in "Ask this note" and "Argue the other side".
// Built with the site, so the server function reads exactly what's published.
import type { APIRoute } from "astro";
import { getAllNotes } from "../../lib/notes";

export async function getStaticPaths() {
  const notes = await getAllNotes();
  return notes.filter((n) => n.data.discuss).map((note) => ({ params: { id: note.id }, props: { note } }));
}

export const GET: APIRoute = ({ props }) => {
  const { note } = props as { note: Awaited<ReturnType<typeof getAllNotes>>[number] };
  const d = note.data;
  return new Response(
    JSON.stringify({
      title: d.title,
      date: d.date.toISOString().slice(0, 10),
      summary: d.summary,
      seed: d.seed ?? null,
      body: note.body ?? "",
      evidence: d.evidence,
    }),
    { headers: { "content-type": "application/json" } },
  );
};
