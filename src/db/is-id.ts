import { z } from 'zod';

// PostgreSQL answers an id that isn't a UUID with an error. For us it's simply something that doesn't exist.
export const isId = (id: unknown): id is string => z.guid().safeParse(id).success;
