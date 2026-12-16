// Learners can type anything, so their text is always wrapped in tags that the prompt says to treat as information only.
// Removing angle brackets keeps it from closing a tag early.
export const typed = (tag: string, text: string) => `<${tag}>${text.replace(/[<>]/g, ' ')}</${tag}>`;
