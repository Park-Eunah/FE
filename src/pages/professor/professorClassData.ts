import type { Course } from "../../api/professorCoursesApi";

export type ClassInfo = {
  id: string;
  title: string;
  term: string;
  count: number;
  code: string;
};

function formatSemester(semester: string) {
  const match = /^(\d{4})-([12])$/.exec(semester);
  return match ? `${match[1]}년 ${match[2]}학기` : semester;
}

type CourseListFields = Pick<Course, "id" | "name" | "semester" | "studentCount" | "joinCode">;

export function toProfessorClass(course: CourseListFields): ClassInfo {
  return {
    id: String(course.id),
    title: course.name,
    term: formatSemester(course.semester),
    count: course.studentCount,
    code: course.joinCode,
  };
}
