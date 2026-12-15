import { parseInline } from '@/core/lessons/inline';

// Shows text with `code` and **bold** parts. Code always reads left to right, also inside Hebrew.
export const RichText = ({ children }: { children: string }) => {
  return parseInline(children).map((part, index) => {
    if (part.type === 'code') {
      return <code key={index} dir="ltr" className="rounded-md bg-soft-strong/60 box-decoration-clone px-1.5 py-0.5 font-mono text-[0.88em] wrap-break-word whitespace-pre-wrap">{part.text}</code>;
    }
    return part.type === 'bold' ? <strong key={index}>{part.text}</strong> : part.text;
  });
};
