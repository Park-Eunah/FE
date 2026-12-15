import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ApiError, errorMessage } from "../../api/client";
import {
  fetchCourseAssignments,
  parseAssignmentDueAt,
  releaseProfessorAssignmentScores,
  type AssignmentScoreRelease,
  type CourseAssignment,
} from "../../api/professorCourseAssignmentsApi";
import { fetchMyCourses, type Course } from "../../api/professorCoursesApi";
import {
  Badge,
  Button,
  Card,
  ConfirmModal,
  DataTable,
  DateTimePicker,
  EmptyState,
  ErrorMessage,
  ListRow,
  Modal,
  PageHeader,
  ProfessorLayout,
  Select,
  useToast,
} from "../../components";
import type { ReviewLoad } from "./gradingReviewData";

const releaseDateTime = new Intl.DateTimeFormat("ko-KR", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Seoul",
});

const RELEASE_STATUS = {
  inProgress: { label: "진행중", tone: "info" },
  inReview: { label: "검토중", tone: "amber" },
  released: { label: "공개완료", tone: "success" },
} as const;

function getReleaseStatus(assignment: CourseAssignment, now: number) {
  const deadline = parseAssignmentDueAt(assignment.dueAt);
  const releaseAt = parseAssignmentDueAt(assignment.scoreReleaseAt ?? "");
  if (assignment.scoreReleased === true || releaseAt <= now) return "released";
  if (!Number.isFinite(deadline)) return undefined;
  if (now <= deadline) return "inProgress";
  if (assignment.scoreReleased === false &&
      (assignment.scoreReleaseAt === null || Number.isFinite(releaseAt))) {
    return "inReview";
  }
}

function formatLocalTime(timestamp: number) {
  return Number.isFinite(timestamp) ? releaseDateTime.format(timestamp) : "미확인";
}

function validateReleaseTime(releaseAt: string | null, deadline: number) {
  const now = Date.now();
  if (releaseAt === null) {
    return now > deadline ? undefined : "과제 마감 후에 바로 공개할 수 있어요.";
  }
  const planned = parseAssignmentDueAt(releaseAt);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(releaseAt) || !Number.isFinite(planned)) {
    return "공개 시각을 입력해 주세요.";
  }
  if (planned <= deadline) return "과제 마감 이후로 공개 시각을 설정해 주세요.";
  if (planned <= now) return "현재 시각 이후로 공개 시각을 설정해 주세요.";
}

function AssignmentReleaseForm({
  assignment,
  onClose,
  onReleased,
}: {
  assignment: CourseAssignment;
  onClose: () => void;
  onReleased: (release: AssignmentScoreRelease, immediate: boolean) => void;
}) {
  const [mode, setMode] = useState<"now" | "scheduled">(
    assignment.scoreReleaseAt ? "scheduled" : "now",
  );
  const [date, setDate] = useState(assignment.scoreReleaseAt?.slice(0, 19) ?? "");
  const [pending, setPending] = useState<{ releaseAt: string | null }>();
  const [fieldError, setFieldError] = useState<string>();
  const [submitError, setSubmitError] = useState<string>();
  const [saving, setSaving] = useState(false);
  const submitting = useRef(false);
  const toast = useToast();
  const deadline = parseAssignmentDueAt(assignment.dueAt);

  function prepareRelease() {
    if (submitting.current) return;
    const releaseAt = mode === "scheduled" ? (date.length === 16 ? date + ":00" : date) : null;
    const error = getReleaseStatus(assignment, Date.now()) === "inReview"
      ? validateReleaseTime(releaseAt, deadline)
      : "이 과제는 지금 점수를 공개하거나 예약할 수 없어요.";
    setFieldError(error);
    setSubmitError(undefined);
    if (!error) setPending({ releaseAt });
  }

  async function confirmRelease() {
    if (!pending || submitting.current) return;
    const error = getReleaseStatus(assignment, Date.now()) === "inReview"
      ? validateReleaseTime(pending.releaseAt, deadline)
      : "이 과제는 지금 점수를 공개하거나 예약할 수 없어요.";
    if (error) {
      setSubmitError(error);
      return;
    }
    submitting.current = true;
    setSaving(true);
    setSubmitError(undefined);
    try {
      const result = await releaseProfessorAssignmentScores(assignment.id, pending.releaseAt);
      onReleased(result, pending.releaseAt === null);
      toast("success", pending.releaseAt === null ? "점수를 공개했어요." : "점수 공개 시각을 저장했어요.");
      onClose();
    } catch (error) {
      const releaseError = error instanceof ApiError
        ? error.errors?.find(({ field }) => field === "releaseAt")?.reason
        : undefined;
      setSubmitError(releaseError ?? errorMessage(error, "점수 공개 요청에 실패했어요."));
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  }

  const confirmation = pending?.releaseAt
    ? `${assignment.title} 과제의 점수를 ${formatLocalTime(parseAssignmentDueAt(pending.releaseAt))}(한국 시간)에 공개합니다.`
    : `${assignment.title} 과제의 점수를 학생에게 바로 공개합니다.`;

  return (
    <>
      {pending === undefined && (
        <Modal
          open
          title="점수 공개 설정"
          description={assignment.title}
          onClose={onClose}
          footer={
            <Button onClick={prepareRelease}>
              {mode === "now" ? "바로 공개" : "공개 예약"}
            </Button>
          }
        >
          <div className="grid gap-4">
            <Select
              label="공개 방식"
              value={mode}
              options={[
                { value: "now", label: "바로 공개" },
                { value: "scheduled", label: "예약 공개" },
              ]}
              onChange={(value) => {
                setMode(value === "scheduled" ? "scheduled" : "now");
                setFieldError(undefined);
              }}
            />
            {mode === "scheduled" && (
              <DateTimePicker
                label="공개 시각 (한국 시간)"
                value={date}
                error={fieldError}
                onChange={(value) => {
                  setDate(value);
                  setFieldError(undefined);
                }}
              />
            )}
            {mode === "now" && fieldError && <ErrorMessage>{fieldError}</ErrorMessage>}
          </div>
        </Modal>
      )}
      <ConfirmModal
        open={pending !== undefined}
        role="dialog"
        title={pending?.releaseAt ? "점수 공개 시각을 저장할까요?" : "점수를 바로 공개할까요?"}
        description={[
          confirmation,
          "공개된 뒤에는 공개 시각을 바꿀 수 없어요.",
          submitError,
        ].filter(Boolean).join("\n\n")}
        confirmLabel={pending?.releaseAt ? "공개 시각 저장" : "점수 공개"}
        loading={saving}
        onCancel={() => {
          if (!submitting.current) setPending(undefined);
        }}
        onConfirm={() => void confirmRelease()}
      />
    </>
  );
}

export function ScoreRelease() {
  const [params, setParams] = useSearchParams();
  const [courses, setCourses] = useState<ReviewLoad<Course[]>>({ status: "loading" });
  const [assignments, setAssignments] = useState<{
    courseId: number;
    result: ReviewLoad<CourseAssignment[]>;
  }>();
  const [attempt, setAttempt] = useState(0);
  const [now, setNow] = useState(Date.now);
  const [settingsId, setSettingsId] = useState<number>();
  const courseList = courses.status === "ready" ? courses.data : [];
  const requestedCourse = params.get("course");
  const course = requestedCourse === null
    ? courseList[0]
    : courseList.find((item) => String(item.id) === requestedCourse);
  const courseId = course?.id;
  const assignmentResult = assignments?.courseId === courseId ? assignments?.result : undefined;
  const assignmentList = assignmentResult?.status === "ready" ? assignmentResult.data : [];
  const requestedAssignment = params.get("assignmentId");
  const settingsAssignment = assignmentList.find((item) => item.id === settingsId);
  const nextUpdate = assignmentList.reduce((next, assignment) => {
    const deadline = parseAssignmentDueAt(assignment.dueAt);
    const releaseAt = parseAssignmentDueAt(assignment.scoreReleaseAt ?? "");
    return Math.min(next, deadline >= now ? deadline + 1 : Infinity, releaseAt > now ? releaseAt : Infinity);
  }, Infinity);

  useEffect(() => {
    if (!Number.isFinite(nextUpdate)) return;
    const timer = window.setTimeout(
      () => setNow(Date.now()),
      Math.min(Math.max(nextUpdate - Date.now(), 1), 2_147_483_647),
    );
    return () => window.clearTimeout(timer);
  }, [nextUpdate, now]);

  useEffect(() => {
    const controller = new AbortController();
    void fetchMyCourses(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setCourses({ status: "ready", data });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setCourses({ status: "error", message: errorMessage(error, "수업을 불러오지 못했어요.") });
        }
      });
    return () => controller.abort();
  }, [attempt]);

  useEffect(() => {
    if (courseId === undefined) return;
    const controller = new AbortController();
    void fetchCourseAssignments(courseId, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setAssignments({ courseId, result: { status: "ready", data } });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          const message = errorMessage(error, "과제 목록을 불러오지 못했어요.");
          setAssignments({ courseId, result: { status: "error", message } });
        }
      });
    return () => controller.abort();
  }, [courseId, attempt]);

  const error = courses.status === "error" ? courses.message
    : assignmentResult?.status === "error" ? assignmentResult.message : undefined;
  const loading = courses.status === "loading" || (courseId !== undefined && !assignmentResult);

  return (
    <ProfessorLayout>
      <PageHeader responsive eyebrow="PROFESSOR · SCORE RELEASE" title="점수 공개" />
      <div className="grid items-start gap-6 min-[1000px]:grid-cols-[280px_minmax(0,1fr)]">
        <Card title="수업 선택" padding="table">
          {courseList.length > 0 ? courseList.map((item) => (
            <ListRow
              key={item.id}
              title={item.name}
              subtitle={item.semester}
              selected={item.id === courseId}
              keyboardNavigation
              onClick={() => {
                setSettingsId(undefined);
                setNow(Date.now());
                setParams({ course: String(item.id) });
              }}
            />
          )) : (
            <p className="m-0 px-6 pb-5 text-sm text-fg-secondary">
              {courses.status === "loading" ? "수업을 불러오는 중이에요." : "선택할 수업이 없어요."}
            </p>
          )}
        </Card>
        <Card title="과제 목록" padding="table">
          {error ? (
            <div className="grid justify-items-start gap-3 px-6 pb-5">
              <ErrorMessage>{error}</ErrorMessage>
              <Button
                variant="secondary"
                onClick={() => {
                  setCourses({ status: "loading" });
                  setAssignments(undefined);
                  setAttempt((value) => value + 1);
                }}
              >
                다시 시도
              </Button>
            </div>
          ) : (
            <DataTable
              rows={assignmentList}
              rowKey={(assignment) => String(assignment.id)}
              selectedKey={settingsId !== undefined ? String(settingsId) : requestedAssignment ?? undefined}
              loading={loading}
              horizontalScroll
              empty={<EmptyState title={course ? "등록된 과제가 없어요" : "수업을 선택해 주세요"} />}
              columns={[
                {
                  key: "title",
                  header: "과제명",
                  render: (assignment) => {
                    const status = getReleaseStatus(assignment, now);
                    const badge = status && RELEASE_STATUS[status];
                    const releaseAt = assignment.scoreReleaseAt;
                    return (
                      <div className="grid gap-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <strong className="break-words text-fg">{assignment.title}</strong>
                          {badge ? <Badge tone={badge.tone}>{badge.label}</Badge> : (
                            <span className="text-sm text-fg-secondary">상태 미확인</span>
                          )}
                        </div>
                        {releaseAt && status && (
                          <span className="text-sm text-fg-secondary">
                            {status === "released" ? "공개" : "공개 예약"}{" "}
                            {formatLocalTime(parseAssignmentDueAt(releaseAt))}
                          </span>
                        )}
                      </div>
                    );
                  },
                },
                {
                  key: "release",
                  header: "점수 공개",
                  width: 150,
                  render: (assignment) => (
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={getReleaseStatus(assignment, now) !== "inReview"}
                      aria-label={`${assignment.title} 점수 공개 또는 예약`}
                      onClick={() => setSettingsId(assignment.id)}
                    >
                      공개/예약
                    </Button>
                  ),
                },
              ]}
            />
          )}
        </Card>
      </div>
      {settingsAssignment && (
        <AssignmentReleaseForm
          key={settingsAssignment.id}
          assignment={settingsAssignment}
          onClose={() => setSettingsId(undefined)}
          onReleased={({ assignmentId, scoreReleaseAt }, immediate) => {
            setNow(Date.now());
            setAssignments((current) => {
              if (!current || current.courseId !== courseId || current.result.status !== "ready") {
                return current;
              }
              const data = current.result.data.map((item) => item.id === assignmentId
                ? { ...item, scoreReleaseAt, scoreReleased: immediate }
                : item);
              return { ...current, result: { status: "ready", data } };
            });
          }}
        />
      )}
    </ProfessorLayout>
  );
}
