import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const notes = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/notes" }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    summary: z.string(),
    kind: z.enum(["experiment", "essay", "field note"]),
    // Name of a map in src/maps (without .svg) to lead the piece.
    map: z.string().optional(),
    mapCaption: z.string().optional(),
    // Set for pieces first published on LinkedIn.
    linkedin: z.union([z.string().url(), z.literal("")]).optional(), // the editor may save an empty field as ""
    // Drafts build in development only.
    draft: z.boolean().default(false),
    // Where the facts in this note can be checked: repo files, run outputs, pages.
    // Each entry is a URL or "owner/repo/path" (optionally "#Heading" for one section).
    // The fabrication check reads these; it warns, it never blocks.
    evidence: z.array(z.string()).default([]),
  }),
});

export const collections = { notes };
