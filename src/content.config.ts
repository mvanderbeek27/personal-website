import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const projects = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/projects' }),
  schema: z.object({
    title: z.string(),
    short: z.string(),
    order: z.number().int().positive(),
    oneLine: z.string(),
    role: z.string(),
    dates: z.string(),
    stack: z.array(z.string()),
    metric: z.string(),
    links: z
      .object({
        demo: z.string().optional(),
        site: z.url().optional(),
        code: z.url().optional(),
        paper: z.string().optional(),
      })
      .default({}),
    featured: z.boolean(),
    codePublic: z.boolean(),
  }),
});

export const collections = { projects };
