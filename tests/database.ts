import { sampleId } from '../src/db/samples/id';

// The tests have their own database, so they never touch your courses.
export const TEST_DATABASE_URL = 'postgres://genec:genec@localhost:5433/genec_test';

export const coursePath = (course: string) => `/courses/${sampleId(course)}`;
export const lessonPath = (course: string, lesson: string) => `${coursePath(course)}/lessons/${sampleId(`${course}/${lesson}`)}`;
export const FAKE_GEMINI_PORT = 3101;
