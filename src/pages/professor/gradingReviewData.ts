import type { ProfessorSubmissionSummary } from "../../api/professorSubmissionsApi";

export type ReviewLoad<T> =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; data: T };

export type ReviewStatus = "PENDING" | "HELD" | "CONFIRMED";

export type SuspicionCode = "NO_LOG" | "BULK_INSERT" | "LOW_EDIT" | "TOO_FAST" | "AWAY";

export type ReviewStudent = {
  id: number;
  name: string;
  studentNo: string | null;
  latestSubmission: ProfessorSubmissionSummary["submission"];
  reviewStatus: ReviewStatus | null;
};

export type ReviewSubmission = {
  id: number;
  code: string;
  language: string | null;
  result: string | null;
  submittedAt: string | null;
  currentScore: number | null;
  testcases: { no: number; passed: boolean | null }[];
};

type ReviewActivity = {
  openedAt: string;
  activeMs: number;
  insertedChars: number;
  deletedChars: number;
  maxInsertChars: number;
  pasteAttempts: number;
  pastedChars: number;
  finalCodeLength: number;
};

export type ReviewProcess = {
  activityLogged: boolean;
  activity: ReviewActivity | null;
  suspicionLabels: { code: SuspicionCode; detail: string }[];
  tamperSuspected: boolean | null;
};

type ReviewAway = { awayMs: number; openAwayCount: number };

export type ReviewStudentDetails = {
  submissionCount?: number | null;
  submission?: ReviewLoad<ReviewSubmission | null>;
  away?: ReviewLoad<ReviewAway | null>;
  process?: ReviewLoad<{ submissionId: number; data: ReviewProcess } | null>;
};

export type ReviewScoreChange = { submissionId: number; score: number; reason: string };
