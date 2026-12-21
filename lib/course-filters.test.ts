import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  applyCourseFilters,
  DEFAULT_COURSE_FILTERS,
  gradeLabel,
  type Course,
} from './course-filters.ts';

function course(code: string, gradeLevels: string[]): Course {
  return {
    id: code,
    dept: 'Science',
    code,
    title: code,
    description: '',
    credits: 1,
    prerequisite: '',
    grade_levels: gradeLevels,
    ap_flag: false,
    repeatable: false,
    additional_notes: '',
    source_page: 1,
  };
}

const openToAll = course('OPEN', []);
const seniorsOnly = course('SENIOR', ['12']);
const freshmenAndSophomores = course('LOWER', ['9', '10']);

test('keeps a course with no listed grades under any grade filter', () => {
  const visible = applyCourseFilters([openToAll, seniorsOnly], {
    ...DEFAULT_COURSE_FILTERS,
    gradeLevels: ['9'],
  });

  assert.deepEqual(
    visible.map((visibleCourse) => visibleCourse.code),
    ['OPEN']
  );
});

test('keeps a course whose grades include the filtered grade', () => {
  const visible = applyCourseFilters([seniorsOnly, freshmenAndSophomores], {
    ...DEFAULT_COURSE_FILTERS,
    gradeLevels: ['10'],
  });

  assert.deepEqual(
    visible.map((visibleCourse) => visibleCourse.code),
    ['LOWER']
  );
});

test('labels a course with no listed grades as open to all grades', () => {
  assert.equal(gradeLabel([]), 'All grades');
});

test('labels a single-grade course with that grade', () => {
  assert.equal(gradeLabel(['12']), 'Gr 12');
});

test('labels a multi-grade course with its full range', () => {
  assert.equal(gradeLabel(['11', '12']), 'Gr 11–12');
});

test('labels the range from lowest to highest grade regardless of listed order', () => {
  assert.equal(gradeLabel(['12', '9', '10']), 'Gr 9–12');
});
