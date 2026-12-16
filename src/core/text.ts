// AI sometimes slips a letter from another alphabet into a Hebrew word, as in "נتונים".
// Whole words in another alphabet are fine: a course can be about Arabic or Russian.
const HEBREW = '\\p{Script=Hebrew}';
const OTHER = '[\\p{Script=Arabic}\\p{Script=Cyrillic}\\p{Script=Greek}\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}\\p{Script=Hangul}\\p{Script=Thai}\\p{Script=Devanagari}]';
const MIXED_WORD = new RegExp(`${HEBREW}${OTHER}|${OTHER}${HEBREW}`, 'u');

export const hasMixedWord = (text: string) => MIXED_WORD.test(text);
