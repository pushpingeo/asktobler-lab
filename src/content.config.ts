import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const notes = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/notes" }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    summary: z.string(),
    // Rob's own words: the point of the note, as he'd put it to Claude. Optional.
    seed: z.string().optional(),
    kind: z.enum(["experiment", "essay", "field note"]),
    // The model that wrote the note, shown on its AI label ("Written by <model>").
    model: z.string().default("Claude"),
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
    // Videos from authoritative sources that explain an idea in the note.
    // start is seconds into the video; why is one line on what it adds.
    watch: z
      .array(
        z.object({
          title: z.string(),
          channel: z.string(),
          url: z.string().url(),
          start: z.coerce.number().optional(),
          why: z.string(),
        }),
      )
      .nullish()
      .transform((v) => v ?? []),
    // Show the "Ask this note" and "Argue the other side" panel. On by default.
    discuss: z.boolean().default(true),
  }),
});

// Project cards on the home and Projects pages. The body is the longer description.
const projects = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/projects" }),
  schema: z.object({
    title: z.string(),
    order: z.coerce.number().default(99),
    status: z.enum(["Live", "Building", "Write-up coming"]),
    point: z.string(), // the one thing it shows
    map: z.string(), // src/maps/<map>.svg
    links: z.array(z.object({ label: z.string(), href: z.string() })).nullish().transform((v) => v ?? []),
    // Path of the note that explains it, as Pages CMS saves it: src/content/notes/<slug>.md
    note: z.string().nullish(),
  }),
});

// Home, About and How this lab works. Each page uses only the fields it needs.
const pages = defineCollection({
  loader: glob({ pattern: "*.md", base: "./src/content/pages" }),
  schema: z.object({
    title: z.string().optional(),
    description: z.string().optional(),
    heading: z.string().optional(),
    lede: z.string().optional(),
    mapCredit: z.string().optional(),
    projectsHeading: z.string().optional(),
    notesHeading: z.string().optional(),
    photo: z.string().optional(),
    photoAlt: z.string().optional(),
  }),
});

export const collections = { notes, projects, pages };
