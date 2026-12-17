'use server';

import { refresh } from 'next/cache';
import { deleteCourse, getCourse } from '@/db/courses';
import { deleteDraft } from '@/db/drafts';

// The learner confirmed losing either an unfinished course or a full one, and only that kind is deleted.
// So if another tab approved the course in the meantime, it stays. One that's already gone counts as deleted.
export const removeCourse = async (courseId: string, unfinished: boolean): Promise<'deleted' | 'approved'> => {
  if (!unfinished) await deleteCourse(courseId);
  else await deleteDraft(courseId);
  refresh();
  return unfinished && (await getCourse(courseId)) ? 'approved' : 'deleted';
};
