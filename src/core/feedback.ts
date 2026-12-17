// What a learner can say about a lesson. Fixed choices only, so there's no text to check.
export const FEEDBACK = ['too_easy', 'just_right', 'too_hard', 'unclear'] as const;
export type Feedback = (typeof FEEDBACK)[number];

// Anything sent by a browser can be changed on the way.
export const isFeedback = (value: unknown): value is Feedback => FEEDBACK.some((option) => option === value);
