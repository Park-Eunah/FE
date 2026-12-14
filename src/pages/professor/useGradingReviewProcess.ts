import { useEffect, useState } from "react";
import { errorMessage } from "../../api/client";
import { fetchProfessorSubmissions } from "../../api/professorSubmissionsApi";
import type { ReviewLoad, ReviewStudent } from "./gradingReviewData";

export function useGradingReviewProcess(problemId: number | undefined) {
  const [roster, setRoster] = useState<{ problemId: number; result: ReviewLoad<ReviewStudent[]> }>();
  const students: ReviewLoad<ReviewStudent[]> | undefined = problemId === undefined
    ? undefined
    : roster?.problemId === problemId ? roster.result : { status: "loading" };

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

  return { students };
}
