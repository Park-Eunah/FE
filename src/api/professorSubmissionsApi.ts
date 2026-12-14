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

export async function fetchProfessorSubmissions(problemId: number, signal: AbortSignal) {
  const items = await request<ProfessorSubmissionSummary[]>(
    `/professor/problems/${problemId}/submissions`,
    { signal },
  );
  if (!Array.isArray(items)) throw new Error("제출 검토 목록을 불러오지 못했어요.");
  return items;
}
