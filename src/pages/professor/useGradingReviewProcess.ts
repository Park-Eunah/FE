import { useEffect, useState } from "react";
import { errorMessage } from "../../api/client";
import {
  fetchProfessorAwaySummary,
  fetchProfessorSubmissionActivity,
  fetchProfessorSubmissionDetail,
  fetchProfessorSubmissions,
} from "../../api/professorSubmissionsApi";
import type { ReviewLoad, ReviewStudent, ReviewStudentDetails } from "./gradingReviewData";

export function useGradingReviewProcess(problemId: number | undefined) {
  const [roster, setRoster] = useState<{ problemId: number; result: ReviewLoad<ReviewStudent[]> }>();
  const [selection, setSelection] = useState<{ problemId: number; studentId: number }>();
  const [submission, setSubmission] = useState<{
    problemId: number;
    studentId: number;
    submissionId: number;
    result: NonNullable<ReviewStudentDetails["submission"]>;
  }>();
  const [process, setProcess] = useState<{
    problemId: number;
    studentId: number;
    submissionId: number;
    result: NonNullable<ReviewStudentDetails["process"]>;
  }>();
  const [away, setAway] = useState<{
    problemId: number;
    studentId: number;
    result: NonNullable<ReviewStudentDetails["away"]>;
  }>();
  const students: ReviewLoad<ReviewStudent[]> | undefined = problemId === undefined
    ? undefined
    : roster?.problemId === problemId ? roster.result : { status: "loading" };
  const student = selection?.problemId === problemId && students?.status === "ready"
    ? students.data.find(({ id }) => id === selection?.studentId)
    : undefined;
  const studentId = student?.id;
  const submissionId = student?.latestSubmission?.submissionId;

  useEffect(() => {
    if (problemId === undefined) return;
    const controller = new AbortController();
    void fetchProfessorSubmissions(problemId, controller.signal)
      .then((items) => {
        if (controller.signal.aborted) return;
        const data: ReviewStudent[] = items.map(({ studentId, studentName, studentNo, submission }) => ({
          id: studentId,
          name: studentName,
          studentNo,
          latestSubmission: submission,
          reviewStatus: null,
        }));
        setRoster({ problemId, result: { status: "ready", data } });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        const message = errorMessage(error, "제출 검토 목록을 불러오지 못했어요.");
        setRoster({ problemId, result: { status: "error", message } });
      });
    return () => controller.abort();
  }, [problemId]);

  useEffect(() => {
    if (problemId === undefined || studentId === undefined || submissionId == null) return;
    const controller = new AbortController();
    const selected = { problemId, studentId, submissionId };
    void fetchProfessorSubmissionDetail(submissionId, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        if (data && (data.problemId !== problemId || data.studentId !== studentId)) {
          throw new Error("선택한 학생의 제출 상세를 확인할 수 없어요.");
        }
        setSubmission({ ...selected, result: { status: "ready", data } });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        const message = errorMessage(error, "제출 상세를 불러오지 못했어요.");
        setSubmission({ ...selected, result: { status: "error", message } });
      });
    return () => controller.abort();
  }, [problemId, studentId, submissionId]);

  useEffect(() => {
    if (problemId === undefined || studentId === undefined || submissionId == null) return;
    const controller = new AbortController();
    const selected = { problemId, studentId, submissionId };
    void fetchProfessorSubmissionActivity(submissionId, controller.signal)
      .then((activity) => {
        if (controller.signal.aborted) return;
        if (activity && (activity.problemId !== problemId || activity.studentId !== studentId)) {
          throw new Error("선택한 학생의 제출 과정 기록을 확인할 수 없어요.");
        }
        const data = activity && { submissionId, data: activity };
        setProcess({ ...selected, result: { status: "ready", data } });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        const message = errorMessage(error, "제출 과정 기록을 불러오지 못했어요.");
        setProcess({ ...selected, result: { status: "error", message } });
      });
    return () => controller.abort();
  }, [problemId, studentId, submissionId]);

  useEffect(() => {
    if (problemId === undefined || studentId === undefined) return;
    const controller = new AbortController();
    void fetchProfessorAwaySummary(problemId, studentId, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setAway({ problemId, studentId, result: { status: "ready", data } });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        const message = errorMessage(error, "화면 이탈 기록을 불러오지 못했어요.");
        setAway({ problemId, studentId, result: { status: "error", message } });
      });
    return () => controller.abort();
  }, [problemId, studentId]);

  const studentDetails: Partial<Record<number, ReviewStudentDetails>> = {};
  if (studentId !== undefined) {
    const matchesAway = away?.problemId === problemId && away?.studentId === studentId;
    const details: ReviewStudentDetails = {
      away: matchesAway ? away.result : { status: "loading" },
    };
    if (submissionId != null) {
      const matchesSubmission = submission?.problemId === problemId &&
        submission?.studentId === studentId && submission.submissionId === submissionId;
      const matchesProcess = process?.problemId === problemId &&
        process?.studentId === studentId && process.submissionId === submissionId;
      details.submission = matchesSubmission ? submission.result : { status: "loading" };
      details.process = matchesProcess ? process.result : { status: "loading" };
    }
    studentDetails[studentId] = details;
  }

  return {
    students,
    studentDetails,
    onSelectStudent: (id: number) => {
      if (problemId === undefined || id === studentId) return;
      setSubmission(undefined);
      setProcess(undefined);
      setAway(undefined);
      setSelection({ problemId, studentId: id });
    },
  };
}
