export interface Course {
  id: string;
  dept: string;
  code: string;
  title: string;
  description: string;
  credits: number;
  prerequisite: string;
  grade_levels: string[];
  ap_flag: boolean;
  level?: string;
  repeatable: boolean;
  additional_notes: string;
  source_page: number;
}

export interface FilterOptions {
  departments: string[];
  credits: number[];
  gradeLevels: string[];
  levels: string[];
  apOnly: boolean;
  repeatableOnly: boolean;
  sortBy: 'code' | 'title' | 'dept' | 'credits';
  sortOrder: 'asc' | 'desc';
}

export const DEFAULT_COURSE_FILTERS: FilterOptions = {
  departments: [],
  credits: [],
  gradeLevels: [],
  levels: [],
  apOnly: false,
  repeatableOnly: false,
  sortBy: 'code',
  sortOrder: 'asc',
};

function isOpenToGrades(course: Course, gradeLevels: string[]): boolean {
  return (
    gradeLevels.length === 0 ||
    course.grade_levels.length === 0 ||
    course.grade_levels.some((grade) => gradeLevels.includes(grade))
  );
}

function compareCourses(first: Course, second: Course, sortBy: FilterOptions['sortBy']): number {
  switch (sortBy) {
    case 'code':
      return first.code.toLowerCase().localeCompare(second.code.toLowerCase());

    case 'title':
      return first.title.toLowerCase().localeCompare(second.title.toLowerCase());

    case 'dept':
      return first.dept.toLowerCase().localeCompare(second.dept.toLowerCase());

    case 'credits':
      return first.credits - second.credits;
  }
}

export function applyCourseFilters(courses: Course[], filters: FilterOptions): Course[] {
  const filtered = courses.filter((course) => {
    const departmentMatch =
      filters.departments.length === 0 || filters.departments.includes(course.dept);
    const creditMatch = filters.credits.length === 0 || filters.credits.includes(course.credits);
    const levelMatch =
      filters.levels.length === 0 || (!!course.level && filters.levels.includes(course.level));
    const apMatch = !filters.apOnly || course.ap_flag;
    const repeatableMatch = !filters.repeatableOnly || course.repeatable;

    return (
      departmentMatch &&
      creditMatch &&
      isOpenToGrades(course, filters.gradeLevels) &&
      levelMatch &&
      apMatch &&
      repeatableMatch
    );
  });

  const direction = filters.sortOrder === 'asc' ? 1 : -1;

  return filtered.sort(
    (first, second) => direction * compareCourses(first, second, filters.sortBy)
  );
}

export function gradeLabel(gradeLevels: string[]): string {
  if (gradeLevels.length === 0) {
    return 'All grades';
  }

  const grades = gradeLevels.map(Number);
  const lowest = Math.min(...grades);
  const highest = Math.max(...grades);

  return lowest === highest ? `Gr ${lowest}` : `Gr ${lowest}–${highest}`;
}
