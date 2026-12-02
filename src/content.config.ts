import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const projects = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/projects' }),
  schema: ({ image }) => z.object({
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
        paper: z.url().optional(),
      })
      .default({}),
    preview: z
      .discriminatedUnion('kind', [
        z.object({ kind: z.literal('image'), src: image(), alt: z.string() }),
        z.object({
          kind: z.literal('video'),
          src: z.string(),
          poster: z.string(),
          frame: z.enum(['wide', 'wide-bottom', 'phone']),
          alt: z.string(),
        }),
      ])
      .optional(),
    featured: z.boolean(),
    codePublic: z.boolean(),
  }),
});

export const collections = { projects };
