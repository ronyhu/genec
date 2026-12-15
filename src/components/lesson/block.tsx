import { getTranslations } from 'next-intl/server';
import type { Block, BlockOf, UnsupportedBlock } from '@/core/lessons/blocks';
import { paragraphs } from '@/core/lessons/inline';
import { RichText } from './rich-text';

// One component per block type. Leaving one out is a TypeScript error.
const bodies: { [Type in Block['type']]: (props: { block: BlockOf<Type> }) => React.ReactNode } = {
  text: ({ block }) => <Paragraphs text={block.text} />,
  code: ({ block }) => (
    <pre dir="ltr" tabIndex={0} className="overflow-x-auto rounded-[14px] border border-line bg-panel px-5 py-4 font-mono text-sm leading-relaxed">
      <code>{block.code}</code>
    </pre>
  ),
  callout: ({ block }) => <Paragraphs text={block.text} />,
  steps: ({ block }) => (
    <ol className="flex flex-col gap-3.5">
      {block.steps.map((step, index) => (
        <li key={index} className="flex gap-3.5 text-[17px] leading-[1.7]">
          <span aria-hidden="true" className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-soft-strong text-sm font-semibold">{index + 1}</span>
          <span className="min-w-0"><RichText>{step}</RichText></span>
        </li>
      ))}
    </ol>
  ),
};

export const LessonBlock = async ({ block, id }: { block: Block | UnsupportedBlock; id: string }) => {
  if (block.type === 'unsupported') {
    const t = await getTranslations('lesson');
    return <p className="rounded-[14px] border border-dashed border-line-strong p-5 text-[15px] text-muted"><bdi>{t('unsupported')}</bdi></p>;
  }
  const Body = bodies[block.type] as (props: { block: Block }) => React.ReactNode;
  return (
    <section id={id} className={`flex scroll-mt-6 flex-col gap-3 ${block.type === 'callout' ? 'rounded-2xl bg-soft p-5 sm:p-6' : ''}`}>
      {block.heading && <h2 className="font-heading text-[21px] leading-snug font-semibold text-balance">{block.heading}</h2>}
      <Body block={block} />
    </section>
  );
};

const Paragraphs = ({ text }: { text: string }) => {
  return paragraphs(text).map((paragraph, index) => (
    <p key={index} className="text-[17px] leading-[1.75] text-pretty"><RichText>{paragraph}</RichText></p>
  ));
};
