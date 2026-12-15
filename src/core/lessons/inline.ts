export type InlinePart = { type: 'text' | 'code' | 'bold'; text: string };

// Splits text into plain, `code` and **bold** parts.
export const parseInline = (text: string): InlinePart[] => {
  return text
    .split(/(`[^`]+`|\*\*[^*\n]+\*\*)/)
    .filter(Boolean)
    .map((part) => {
      if (/^`[^`]+`$/.test(part)) return { type: 'code', text: part.slice(1, -1) };
      if (/^\*\*[^*]+\*\*$/.test(part)) return { type: 'bold', text: part.slice(2, -2) };
      return { type: 'text', text: part };
    });
};

export const paragraphs = (text: string) => text.split(/\n\s*\n/).filter((paragraph) => paragraph.trim());
