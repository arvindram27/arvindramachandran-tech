import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const queryRow = z.object({
  kind: z.literal("query"),
  query: z.string(),
  code: z.string(),
  text: z.string(),
  pass: z.boolean().optional(),
});

const kvRow = z.object({
  kind: z.literal("kv"),
  label: z.string(),
  value: z.string(),
});

const project = z.object({
  order: z.number().int().positive(),
  name: z.string(),
  headline: z.string(),
  tagline: z.string(),
  lead: z.array(z.string()),
  stack: z.string(),
  repoUrl: z.url(),
  decisionNote: z.string(),
  evidence: z.object({
    file: z.string(),
    meta: z.string(),
    rows: z.array(z.discriminatedUnion("kind", [queryRow, kvRow])),
    foot: z.string(),
  }),
  decisions: z.array(
    z.object({
      title: z.string(),
      body: z.string(),
      rejected: z.string(),
    }),
  ),
  after: z.object({
    whatDoesNotWork: z.array(z.string()),
    doesNotProve: z.array(z.string()),
    howToCheck: z.string(),
    differently: z.string(),
  }),
  meta: z.object({
    title: z.string(),
    description: z.string(),
  }),
});

const projects = defineCollection({
  loader: glob({ pattern: "**/*.json", base: "./src/content/projects" }),
  schema: project,
});

export const collections = { projects };
