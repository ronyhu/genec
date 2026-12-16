import { createHash } from 'node:crypto';

// Turns a name such as "python/3-1" into a UUID that is always the same, so samples keep their addresses.
export const sampleId = (name: string) => {
  const hex = createHash('sha256').update(`genec sample ${name}`).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-8${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
};
