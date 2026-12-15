// Courses Gemini wrote during the quality tests. The database replaces this folder in step 3.
import type { Course } from '@/core/course';
import { readLesson } from '@/core/lessons/lesson';
import architecture from './architecture.json';
import pythonEnglish from './python-en.json';
import python from './python.json';
import stocks from './stocks.json';

type Sample = { course: Course; lessons: Record<string, unknown> };
const samples = [python, architecture, stocks, pythonEnglish] as Sample[];

const find = (courseId: string) => samples.find((sample) => sample.course.id === courseId);

export const getCourse = (courseId: string) => find(courseId)?.course ?? null;

export const getLesson = (courseId: string, lessonId: string) => {
  const lessons = find(courseId)?.lessons;
  return lessons && Object.hasOwn(lessons, lessonId) ? readLesson(lessons[lessonId]) : null;
};
