import { expect, test } from 'vitest';
import { FEEDBACK, isFeedback } from './feedback';

test('only the fixed choices are feedback', () => {
  expect(FEEDBACK.every(isFeedback)).toBe(true);
  for (const value of ['', 'TOO_EASY', 'great', null, undefined, 0, ['too_easy'], { feedback: 'too_easy' }]) expect(isFeedback(value)).toBe(false);
});
