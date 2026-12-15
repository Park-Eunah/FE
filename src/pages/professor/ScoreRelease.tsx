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
  DateTimePicker,
  EmptyState,
  ErrorMessage,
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
  onReleased,
}: {
  assignment: CourseAssignment;
  onReleased: (release: AssignmentScoreRelease, immediate: boolean) => void;
}) {
  const [mode, setMode] = useState<"now" | "scheduled">(
    assignment.scoreReleaseAt ? "scheduled" : "now",
  );
  const [date, setDate] = useState(assignment.scoreReleaseAt?.slice(0, 19) ?? "");
  const [now, setNow] = useState(Date.now);
  const [pending, setPending] = useState<{ releaseAt: string | null }>();
  const [fieldError, setFieldError] = useState<string>();
  const [submitError, setSubmitError] = useState<string>();
  const [saving, setSaving] = useState(false);
  const submitting = useRef(false);
  const toast = useToast();
  const deadline = parseAssignmentDueAt(assignment.dueAt);
  const savedTime = assignment.scoreReleaseAt ? parseAssignmentDueAt(assignment.scoreReleaseAt) : NaN;
  const stateAvailable = typeof assignment.scoreReleased === "boolean" &&
    (assignment.scoreReleaseAt === null || Number.isFinite(savedTime));
  const released = assignment.scoreReleased === true || savedTime <= now;
  const scheduled = savedTime > now && !released;
  const canRequest = stateAvailable && !released && Number.isFinite(deadline);
  const nextUpdate = Math.min(deadline > now ? deadline + 1 : Infinity, savedTime > now ? savedTime : Infinity);

  useEffect(() => {
    if (!Number.isFinite(nextUpdate)) return;
    const timer = window.setTimeout(
      () => setNow(Date.now()),
      Math.min(Math.max(nextUpdate - Date.now(), 1), 2_147_483_647),
    );
    return () => window.clearTimeout(timer);
  }, [nextUpdate, now]);

  function prepareRelease() {
    if (!canRequest || submitting.current) return;
    const releaseAt = mode === "scheduled" ? (date.length === 16 ? date + ":00" : date) : null;
    const error = validateReleaseTime(releaseAt, deadline);
    setFieldError(error);
    setSubmitError(undefined);
    if (!error) setPending({ releaseAt });
  }

  async function confirmRelease() {
    if (!pending || submitting.current) return;
    const error = savedTime <= Date.now()
      ? "이미 공개된 과제의 공개 시각은 변경할 수 없어요."
      : validateReleaseTime(pending.releaseAt, deadline);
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
      setDate(result.scoreReleaseAt.slice(0, 19));
      setNow(Date.now());
      setPending(undefined);
      toast("success", pending.releaseAt === null ? "점수를 공개했어요." : "점수 공개 시각을 저장했어요.");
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

  const actionLabel = mode === "now" ? "바로 공개" : scheduled ? "공개 시각 변경" : "공개 예약";
  const stateLabel = stateAvailable ? (released ? "공개됨" : scheduled ? "공개 예약" : "미공개") : "확인 불가";
  const confirmation = pending?.releaseAt
    ? `${assignment.title} 과제의 점수를 ${formatLocalTime(parseAssignmentDueAt(pending.releaseAt))}(한국 시간)에 공개합니다.`
    : `${assignment.title} 과제의 점수를 학생에게 바로 공개합니다.`;

  return (
    <Card title={assignment.title} action={<Badge tone={released ? "success" : "neutral"}>{stateLabel}</Badge>}>
      <div className="grid gap-5">
        <dl className="m-0 grid gap-4 min-[1000px]:grid-cols-2">
          <div>
            <dt className="text-sm text-fg-secondary">과제 마감 시각 (한국 시간)</dt>
            <dd className="m-0 mt-1 font-semibold text-fg">{formatLocalTime(deadline)}</dd>
          </div>
          <div>
            <dt className="text-sm text-fg-secondary">점수 공개 시각 (한국 시간)</dt>
            <dd className="m-0 mt-1 font-semibold text-fg">
              {assignment.scoreReleaseAt ? formatLocalTime(savedTime) : stateAvailable ? "미설정" : "미확인"}
            </dd>
          </div>
        </dl>
        {!stateAvailable && (
          <p className="m-0 text-sm text-fg-secondary">서버에서 점수 공개 상태를 확인할 수 없어요.</p>
        )}
        {canRequest && (
          <>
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
            {mode === "scheduled" ? (
              <DateTimePicker
                label="공개 시각 (한국 시간)"
                value={date}
                error={fieldError}
                onChange={(value) => {
                  setDate(value);
                  setFieldError(undefined);
                }}
              />
            ) : now <= deadline || fieldError ? (
              <p className="m-0 text-sm text-fg-secondary">
                {fieldError ?? "과제 마감 후에 바로 공개할 수 있어요."}
              </p>
            ) : null}
            <div className="flex justify-end">
              <Button
                disabled={mode === "now" && now <= deadline}
                loading={saving}
                onClick={prepareRelease}
              >
                {actionLabel}
              </Button>
            </div>
          </>
        )}
      </div>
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
    </Card>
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
  const courseList = courses.status === "ready" ? courses.data : [];
  const requestedCourse = params.get("course");
  const course = requestedCourse === null
    ? courseList[0]
    : courseList.find((item) => String(item.id) === requestedCourse);
  const courseId = course?.id;
  const assignmentResult = assignments?.courseId === courseId ? assignments?.result : undefined;
  const assignmentList = assignmentResult?.status === "ready" ? assignmentResult.data : [];
  const requestedAssignment = params.get("assignmentId");
  const assignment = requestedAssignment === null
    ? assignmentList[0]
    : assignmentList.find((item) => String(item.id) === requestedAssignment);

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
      {courseList.length > 0 && (
        <Card title="공개할 과제">
          <div className="grid gap-4 min-[1000px]:grid-cols-2">
            <Select
              label="수업"
              value={course ? String(course.id) : ""}
              options={[
                { value: "", label: "수업 선택" },
                ...courseList.map(({ id, name }) => ({ value: String(id), label: name })),
              ]}
              onChange={(value) => setParams({ course: value })}
            />
            <Select
              label="과제"
              value={assignment ? String(assignment.id) : ""}
              options={assignmentList.length
                ? [
                    { value: "", label: "과제 선택" },
                    ...assignmentList.map(({ id, title }) => ({ value: String(id), label: title })),
                  ]
                : [{ value: "", label: "선택할 수 있는 과제가 없어요" }]}
              disabled={assignmentList.length === 0}
              onChange={(value) => {
                if (course) setParams({ course: String(course.id), assignmentId: value });
              }}
            />
          </div>
        </Card>
      )}
      {error ? (
        <Card>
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
        </Card>
      ) : loading ? (
        <Card>
          <p role="status" className="m-0 text-sm text-fg-secondary">과제를 불러오는 중이에요.</p>
        </Card>
      ) : assignment ? (
        <AssignmentReleaseForm
          key={assignment.id}
          assignment={assignment}
          onReleased={({ assignmentId, scoreReleaseAt }, immediate) => {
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
      ) : (
        <Card>
          <EmptyState title={course
            ? assignmentList.length ? "공개할 과제를 선택해 주세요" : "이 수업에 등록된 과제가 없어요"
            : courseList.length ? "수업을 선택해 주세요" : "담당 수업이 없어요"} />
        </Card>
      )}
    </ProfessorLayout>
  );
}
