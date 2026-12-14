import { request } from "./client";
import type { ApiVerdict, SubmissionApiStatus } from "./types";

export type SubmissionSuspicionCode = "NO_LOG" | "BULK_INSERT" | "LOW_EDIT" | "TOO_FAST" | "AWAY";

type SubmissionSuspicionLabel = { code: SubmissionSuspicionCode; detail: string };

export type ProfessorSubmissionSummary = {
  studentId: number;
  studentName: string;
  studentNo: string | null;
  submission: {
    submissionId: number;
    status: SubmissionApiStatus;
    verdict: ApiVerdict | null;
    passedCount: number | null;
    totalCount: number;
    submittedAt: string;
    autoScore: number | null;
    finalScore: number | null;
    suspicionLabels: SubmissionSuspicionLabel[];
    tamperSuspected: boolean | null;
  } | null;
};

export type ProfessorSubmissionActivity = {
  submissionId: number;
  problemId: number;
  studentId: number;
  activityLogged: boolean;
  activity: {
    openedAt: string;
    activeMs: number;
    insertedChars: number;
    deletedChars: number;
    maxInsertChars: number;
    pasteAttempts: number;
    pastedChars: number;
    finalCodeLength: number;
  } | null;
  suspicionLabels: SubmissionSuspicionLabel[];
  tamperSuspected: boolean | null;
};

export async function fetchProfessorSubmissions(problemId: number, signal: AbortSignal) {
  const items = await request<ProfessorSubmissionSummary[]>(
    `/professor/problems/${problemId}/submissions`,
    { signal },
  );
  if (!Array.isArray(items)) throw new Error("제출 검토 목록을 불러오지 못했어요.");
  return items;
}

export async function fetchProfessorSubmissionActivity(submissionId: number, signal: AbortSignal) {
  const activity = await request<ProfessorSubmissionActivity | null>(
    "/professor/submissions/" + submissionId + "/activity",
    { signal },
  );
  if (activity !== null &&
      (activity?.submissionId !== submissionId || !Array.isArray(activity.suspicionLabels))) {
    throw new Error("제출 과정 기록을 불러오지 못했어요.");
  }
  return activity;
}
