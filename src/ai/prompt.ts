// Builds prompts that know what's in them. The app's own words come from the code. Everything else, written by a learner or
// by AI, must be marked as content, and askGemini sends content only after a safety check passed for it.
class PromptText {
  readonly #made = true; // can't be copied or added from outside, so an object that only looks like a prompt doesn't have it
  readonly contents: readonly string[];
  constructor(readonly text: string, contents: readonly string[]) {
    this.contents = Object.freeze([...contents]);
    Object.freeze(this); // what was marked can't change later
  }
  static isReal(value: unknown): value is PromptText {
    return typeof value === 'object' && value !== null && #made in value;
  }
}
export type Prompt = PromptText; // only the type, so a prompt can only be made by the functions below
export const isPrompt = (value: unknown): value is Prompt => PromptText.isReal(value);

// Use it as a tag: write`Plan a course for ${typed('subject', subject)}`. An unmarked string inside it is refused.
export const write = (strings: TemplateStringsArray, ...values: (Prompt | number)[]): Prompt => {
  const parts = values.map((value) => {
    if (typeof value === 'number') return new PromptText(String(value), []);
    if (!isPrompt(value)) throw new Error('A prompt contains text that is not marked as content.');
    return value;
  });
  return new PromptText(strings.map((text, index) => text + (parts[index]?.text ?? '')).join(''), parts.flatMap((part) => part.contents));
};

export const join = (prompts: Prompt[], separator: '\n' | ', ' | '; '): Prompt =>
  new PromptText(prompts.map((prompt) => prompt.text).join(separator), prompts.flatMap((prompt) => prompt.contents));

// Without angle brackets, a text can't close its tag early.
const clean = (text: string) => text.replace(/[<>]/g, ' ');

// Without line breaks, a text can't look like a new rule of ours.
export const oneLine = (text: string) => text.replace(/\s+/g, ' ').trim();

// Text that the app didn't write itself, typed by a learner or written by AI. It can say anything, so it's always wrapped in
// tags that the prompt says to treat as information only.
export const typed = (tag: string, text: string): Prompt => {
  const inside = clean(oneLine(text));
  return new PromptText(`<${tag}>${inside}</${tag}>`, inside.trim() ? [inside] : []);
};

// A long text that keeps its lines. `parts` are the pieces it's made of. A check of the whole text then covers each of them too.
export const typedLines = (tag: string, text: string, parts: string[]): Prompt => {
  const inside = clean(text);
  const pieces = parts.map((part) => clean(oneLine(part)));
  if (pieces.some((piece) => !inside.includes(piece))) throw new Error('A part is missing from the text.');
  return new PromptText(`<${tag}>${inside}</${tag}>`, [inside, ...pieces].filter((piece) => piece.trim()));
};

// Two kinds of values that come from a fixed list or format, so they can't carry a message.
export const languageText = (code: string): Prompt => {
  const name = new Intl.DisplayNames('en', { type: 'language', fallback: 'none' }).of(code);
  if (!name) throw new Error('Unknown language.');
  return new PromptText(name, []);
};
export const dateText = (date: string): Prompt => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Not a date.');
  return new PromptText(date, []);
};
