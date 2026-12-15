import { z } from 'zod';
import { readBlocks } from './blocks';
import { exerciseSchema } from './exercises';

const sourceSchema = z.object({
  title: z.string().min(1),
  url: z.url({ protocol: /^https?$/ }),
  language: z.string().min(2), // a language code, such as "en"
  reason: z.string().min(1),
});
export type Source = z.infer<typeof sourceSchema>;

const savedLessonSchema = z.object({
  blocks: z.array(z.unknown()).min(1),
  exercises: z.array(exerciseSchema),
  sources: z.array(sourceSchema),
});

// Checks a saved lesson and returns it ready to show.
export const readLesson = (saved: unknown) => {
  const { blocks, ...rest } = savedLessonSchema.parse(saved);
  return { ...rest, blocks: readBlocks(blocks) };
};
export type LessonContent = ReturnType<typeof readLesson>;
