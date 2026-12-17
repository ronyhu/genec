// AI sometimes slips a letter from another alphabet into a Hebrew word, as in "נتונים".
// Whole words in another alphabet are fine: a course can be about Arabic or Russian.
const HEBREW = '\\p{Script=Hebrew}';
const OTHER = '[\\p{Script=Arabic}\\p{Script=Cyrillic}\\p{Script=Greek}\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}\\p{Script=Hangul}\\p{Script=Thai}\\p{Script=Devanagari}]';
const MIXED_WORD = new RegExp(`${HEBREW}${OTHER}|${OTHER}${HEBREW}`, 'u');

export const hasMixedWord = (text: string) => MIXED_WORD.test(text);

// Words that already appear in the source may be copied, such as "הπ" in a title the learner wrote.
export const addsMixedWord = (text: string, source: string) =>
  (text.match(/[\p{L}\p{M}]+/gu) ?? []).some((word) => hasMixedWord(word) && !source.includes(word));

// Stricter, for short names: also a Latin letter inside a Hebrew word, as in "סpanis". In sentences, "בPython" is common and fine.
export const hasMixedLetters = (text: string) => hasMixedWord(text) || /\p{Script=Hebrew}\p{Script=Latin}|\p{Script=Latin}\p{Script=Hebrew}/u.test(text);

// Ignores capital letters, punctuation and extra spaces.
const simplify = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}+#]+/gu, ' ').trim();
export const sameText = (a: string, b: string) => simplify(a) === simplify(b);

// Invisible characters and look-alike forms can disguise a word. What we check must be exactly what we save and send to AI.
export const cleanText = (text: string) =>
  text.normalize('NFKC').replace(/\p{Cc}/gu, ' ').replace(/[\p{Cf}\p{Co}\p{Cn}\p{Default_Ignorable_Code_Point}]/gu, '').replace(/ {2,}/g, ' ').trim();

// Keeps the direction of a name inside a sentence of the other direction. Without it, "C++" in Hebrew looks like "++C".
export const isolate = (text: string) => `\u2068${text}\u2069`;
