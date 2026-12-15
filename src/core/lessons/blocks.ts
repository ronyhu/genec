// The parts a lesson is made of. To add a new type of block:
//   1. Define it here and add it to the list at the bottom.
//   2. Add a component for it in components/lesson/block.tsx. TypeScript won't compile until you do.
// Lessons that are already saved keep working, because they simply don't use the new type.
import { z } from 'zod';

// Text may contain `code`, **bold** and blank lines between paragraphs. See inline.ts.
const text = z.string().trim().min(1);
const heading = text.optional();

const textBlock = z.object({ type: z.literal('text'), heading, text });
const codeBlock = z.object({ type: z.literal('code'), heading, code: z.string().min(1) });
const calloutBlock = z.object({ type: z.literal('callout'), heading, text });
const stepsBlock = z.object({ type: z.literal('steps'), heading, steps: z.array(text).min(1) });

export const blockSchema = z.discriminatedUnion('type', [textBlock, codeBlock, calloutBlock, stepsBlock]);
export type Block = z.infer<typeof blockSchema>;
export type BlockOf<Type extends Block['type']> = Extract<Block, { type: Type }>;

// Stands in for a saved block we can't read, so one bad block never breaks a whole lesson.
export type UnsupportedBlock = { type: 'unsupported' };

export const readBlocks = (saved: unknown[]): (Block | UnsupportedBlock)[] => {
  return saved.map((block) => blockSchema.safeParse(block).data ?? { type: 'unsupported' });
};
