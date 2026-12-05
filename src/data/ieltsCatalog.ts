import type { IeltsTest } from '../types';
import { ACADEMIC_IELTS_TESTS_PART1 } from './ieltsAcademicTests';
import { ACADEMIC_IELTS_TESTS_PART2 } from './ieltsAcademicMore';
import { GENERAL_IELTS_TESTS } from './ieltsGeneralTests';
export { IELTS_DRILL_MODULES, IELTS_HERO_IMAGE } from './ieltsDrills';

export const STARTER_IELTS_TESTS: Omit<IeltsTest, 'authorUid' | 'createdAt'>[] = [
  ...ACADEMIC_IELTS_TESTS_PART1,
  ...ACADEMIC_IELTS_TESTS_PART2,
  ...GENERAL_IELTS_TESTS,
];
