import { useEffect, useState } from "react";
import type { AssignmentPolicies, CourseAssignment } from "../../api/professorCourseAssignmentsApi";
import { readSavedProblems, type ProblemStatus, type SavedProblem } from "./savedProblems";

export type Assignment = {
  id: number;
  classId?: string;
  title: string;
  deadline?: string;
  submitted: number;
  policies: { [Key in keyof AssignmentPolicies]: boolean | null };
  status: ProblemStatus;
  publishAt?: string;
};

export const ASSIGNMENT_POLICY_OPTIONS = [
  { key: "fullscreenRequired", label: "전체화면 필수" },
  { key: "pasteBlocked", label: "복사·붙여넣기·끌어다 놓기 차단" },
  { key: "activityLogged", label: "제출 과정·화면 이탈 기록 수집" },
] as const satisfies readonly { key: keyof AssignmentPolicies; label: string }[];

export function formatAssignmentPolicy(enabled: boolean | null | undefined) {
  if (enabled == null) return "미확인";
  return enabled ? "켜짐" : "꺼짐";
}

export const DEFAULT_ASSIGNMENT_POLICIES: AssignmentPolicies = {
  fullscreenRequired: false,
  pasteBlocked: false,
  activityLogged: false,
};

export const ASSIGNMENT_STATUS_LABEL = {
  SCHEDULED: "예약",
  PUBLISHED: "공개",
  CLOSED: "종료",
} as const;

export type AssignmentState = keyof typeof ASSIGNMENT_STATUS_LABEL;

export function formatAssignmentDeadline(deadline: string | undefined, now: number) {
  const timestamp = Date.parse(deadline ?? "");
  if (!Number.isFinite(timestamp)) return "마감일 미설정";
  const date = new Intl.DateTimeFormat("ko-KR", {
    month: "long",
    day: "numeric",
    timeZone: "Asia/Seoul",
  }).format(timestamp);
  return timestamp <= now ? `${date} · 마감` : date;
}

export type AssignmentView = Omit<Assignment, "status"> & { status: AssignmentState };

type AssignmentSort = "default" | "registered" | "deadline" | "title-asc" | "title-desc";

export const ASSIGNMENT_SORT_OPTIONS: { value: AssignmentSort; label: string }[] = [
  { value: "default", label: "기본 순서" },
  { value: "registered", label: "등록순 (최신순)" },
  { value: "deadline", label: "마감순" },
  { value: "title-asc", label: "제목 오름차순" },
  { value: "title-desc", label: "제목 내림차순" },
];

const titleOrder = new Intl.Collator("ko-KR", { numeric: true });

function deadlineOrder(deadline?: string) {
  const time = Date.parse(deadline ?? "");
  return Number.isFinite(time) ? time : Infinity;
}

export function sortAssignments<T extends Pick<Assignment, "id" | "deadline" | "title">>(
  items: T[],
  sort: AssignmentSort,
) {
  if (sort === "default") return items;
  return [...items].sort((a, b) => {
    switch (sort) {
      case "registered":
        return b.id - a.id;
      case "deadline": {
        const first = deadlineOrder(a.deadline);
        const second = deadlineOrder(b.deadline);
        return first === second ? 0 : first < second ? -1 : 1;
      }
      case "title-asc":
        return titleOrder.compare(a.title, b.title);
      case "title-desc":
        return titleOrder.compare(b.title, a.title);
    }
  });
}

function savedProblemKey(problem: SavedProblem, index: number) {
  return problem.sampleId === undefined ? "saved-" + index : "sample-" + problem.sampleId;
}

export function readEditableProblem(
  key: string,
): { problem: SavedProblem; index: number } | undefined {
  const saved = readSavedProblems();
  const index = saved.findIndex((problem, index) => savedProblemKey(problem, index) === key);
  return index >= 0 ? { problem: saved[index], index } : undefined;
}

export function toProfessorAssignment(
  courseId: string,
  record: CourseAssignment,
): Assignment & { classId: string } {
  return {
    id: record.id,
    classId: courseId,
    title: record.title,
    deadline: record.dueAt,
    policies: {
      fullscreenRequired: record.fullscreenRequired ?? null,
      pasteBlocked: record.pasteBlocked ?? null,
      activityLogged: record.activityLogged ?? null,
    },
    status: "PUBLISHED",
    submitted: record.problems[0]?.submittedStudentCount ?? 0,
  };
}

export function readProfessorDrafts(courseId: string | null) {
  try {
    return readSavedProblems()
      .map((problem, index) => ({ ...problem, editKey: savedProblemKey(problem, index) }))
      .filter((problem) => problem.status === "DRAFT" && (!courseId || problem.classId === courseId));
  } catch {
    return [];
  }
}

export function getAssignmentStatus(assignment: Assignment, now: number): AssignmentState {
  const publishAt = Date.parse(assignment.publishAt ?? "");
  if (assignment.status === "DRAFT" || (assignment.status === "SCHEDULED" && !(publishAt <= now)))
    return "SCHEDULED";
  return Date.parse(assignment.deadline ?? "") <= now ? "CLOSED" : "PUBLISHED";
}

export function useAssignmentClock(assignments: Assignment[]) {
  const [now, setNow] = useState(Date.now);
  const nextChangeAt = assignments.reduce((next, assignment) => {
    const status = getAssignmentStatus(assignment, now);
    const date =
      status === "PUBLISHED"
        ? assignment.deadline
        : assignment.status === "SCHEDULED" && status === "SCHEDULED"
          ? assignment.publishAt
          : undefined;
    const time = Date.parse(date ?? "");
    return time > now ? Math.min(next, time) : next;
  }, Infinity);

  useEffect(() => {
    if (!Number.isFinite(nextChangeAt)) return;
    const timeout = window.setTimeout(
      () => setNow(Date.now()),
      Math.min(Math.max(nextChangeAt - Date.now(), 0), 2_147_483_647),
    );
    return () => window.clearTimeout(timeout);
  }, [nextChangeAt, now]);

  return now;
}
