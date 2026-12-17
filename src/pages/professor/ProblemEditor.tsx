import { ROUTES } from "../../routes";
import { readResourceDefaults } from "../../resourcePolicy";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, BookOpen, FlaskConical, Plus, ShieldCheck } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ProfessorLayout,
  Badge,
  Button,
  Card,
  ConfirmModal,
  EmptyState,
  ErrorMessage,
  FormField,
  PageHeader,
  Select,
  ProgressStepper,
  Toggle,
  useToast,
} from "../../components";
import { formatAssignmentDeadline } from "./professorAssignments";
import type { TestCase } from "./savedProblems";
import { ApiError, errorMessage } from "../../api/client";
import { fetchJudgePackages, type JudgePackages } from "../../api/judgePackagesApi";
import { fetchMyCourses, type Course } from "../../api/professorCoursesApi";
import { fetchCourseAssignments, type CourseAssignment } from "../../api/professorCourseAssignmentsApi";
import {
  PYTEST_FILE_LIMIT_BYTES,
  registerProfessorProblem,
  validateProblemRegistration,
  type RegisterProblemBody,
} from "../../api/professorProblemRegistrationApi";
import type { FieldError, ProblemJudgeMode } from "../../api/types";

const STEPS = [
  { title: "문제 입력", description: "문제와 실행 조건", icon: BookOpen },
  { title: "테스트케이스 설정", description: "입출력 케이스 또는 pytest 코드", icon: FlaskConical },
  { title: "정책 설정", description: "재제출 여부", icon: ShieldCheck },
];
const STEP_DESCRIPTION = [
  "과제 내용과 실행 조건을 입력하세요.",
  "채점에 사용할 테스트케이스를 등록하세요.",
  "문제의 재제출 여부를 설정하세요.",
];

type PytestCodeField = "publicTestCode" | "hiddenTestCode";

function isPytestCodeField(field: string) {
  return field === "publicTestCode" || field === "hiddenTestCode";
}

function testConfigurationField(field: string) {
  return field.startsWith("testcases") || isPytestCodeField(field);
}

export function ProblemEditor() {
  const [searchParams] = useSearchParams();
  const courseId = searchParams.get("course");
  const assignmentId = searchParams.get("assignmentId");
  return (
    <ProblemEditorForm
      key={JSON.stringify([courseId, assignmentId])}
      courseId={courseId}
      assignmentId={assignmentId}
    />
  );
}

function PolicyRow({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-8 border-b border-border py-5 first:pt-0 last:border-b-0">
      <div>
        <strong className="block text-base leading-6 font-bold text-fg">{title}</strong>
        <span className="block text-sm leading-5 text-fg-secondary">{description}</span>
      </div>
      <div className="flex-none [&>label]:flex-row-reverse">{children}</div>
    </div>
  );
}

function ProblemEditorForm({
  courseId,
  assignmentId,
}: {
  courseId: string | null;
  assignmentId: string | null;
}) {
  const navigate = useNavigate();
  const toast = useToast();
  const returnPath = courseId
    ? `${ROUTES.professorClasses}?course=${encodeURIComponent(courseId)}`
    : ROUTES.professorProblems;
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [inputFormat, setInputFormat] = useState("");
  const [outputFormat, setOutputFormat] = useState("");
  const [resourceDefaults] = useState(readResourceDefaults);
  const [timeLimit, setTimeLimit] = useState(String(resourceDefaults.timeSeconds));
  const [memoryLimit, setMemoryLimit] = useState(String(resourceDefaults.memoryMb));
  const [resubmission, setResubmission] = useState(true);
  const [step, setStep] = useState(0);
  const [judgeMode, setJudgeMode] = useState<ProblemJudgeMode>("STDIO");
  const [publicTestCode, setPublicTestCode] = useState("");
  const [hiddenTestCode, setHiddenTestCode] = useState("");
  const [testCases, setTestCases] = useState<TestCase[]>([]);
  const [nextCaseId, setNextCaseId] = useState(1);
  const [showErrors, setShowErrors] = useState(false);
  const [courses, setCourses] = useState<Course[]>([]);
  const [targetCourse, setTargetCourse] = useState(courseId ?? "");
  const [targetAssignment, setTargetAssignment] = useState(assignmentId ?? "");
  const [assignments, setAssignments] = useState<CourseAssignment[]>([]);
  const [coursesError, setCoursesError] = useState("");
  const [assignmentsError, setAssignmentsError] = useState("");
  const [registrationError, setRegistrationError] = useState("");
  const [testCodeErrors, setTestCodeErrors] = useState<FieldError[]>([]);
  const [readingPytestFile, setReadingPytestFile] = useState<PytestCodeField | null>(null);
  const [judgeEnvironment, setJudgeEnvironment] = useState<
    { data: JudgePackages } | { error: string }
  >();
  const [environmentAttempt, setEnvironmentAttempt] = useState(0);
  const [pendingRegistration, setPendingRegistration] = useState<RegisterProblemBody>();
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const course = courses.find((item) => String(item.id) === targetCourse);
  const environment = judgeEnvironment && "data" in judgeEnvironment
    ? judgeEnvironment.data
    : undefined;

  useEffect(() => {
    const controller = new AbortController();
    void fetchJudgePackages(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setJudgeEnvironment({ data });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setJudgeEnvironment({ error: errorMessage(error, "채점 환경 정보를 불러오지 못했어요.") });
        }
      });
    return () => controller.abort();
  }, [environmentAttempt]);

  useEffect(() => {
    const controller = new AbortController();
    void fetchMyCourses(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setCourses(data);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setCoursesError(errorMessage(error));
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!courses.some((item) => String(item.id) === targetCourse)) return;
    const controller = new AbortController();
    void fetchCourseAssignments(Number(targetCourse), controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setAssignments(data);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setAssignmentsError(errorMessage(error));
      });
    return () => controller.abort();
  }, [courses, targetCourse]);

  const selectedAssignment = assignments.find((item) => String(item.id) === targetAssignment);
  function updatePytestCode(field: PytestCodeField, code: string) {
    if (field === "publicTestCode") setPublicTestCode(code);
    else setHiddenTestCode(code);
    setTestCodeErrors((errors) => errors.filter((error) => error.field !== field));
  }

  async function loadPytestFile(field: PytestCodeField, input: HTMLInputElement) {
    const file = input.files?.[0];
    if (!file || readingPytestFile) return;
    setReadingPytestFile(field);
    try {
      if (!/\.py$/i.test(file.name)) throw new Error(".py 파일을 선택해 주세요.");
      if (file.size > PYTEST_FILE_LIMIT_BYTES) throw new Error("파일은 64KB 이하여야 해요.");

      const bytes = await file.arrayBuffer();
      const code = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
      updatePytestCode(field, code);
    } catch (error) {
      input.value = "";
      const reason = error instanceof TypeError || error instanceof DOMException
        ? "파일을 읽지 못했어요. UTF-8로 저장한 .py 파일을 선택해 주세요."
        : errorMessage(error, "테스트 파일을 불러오지 못했어요.");
      setTestCodeErrors((errors) => [
        ...errors.filter((item) => item.field !== field),
        { field, rejectedValue: null, reason },
      ]);
    } finally {
      setReadingPytestFile(null);
    }
  }

  const prepareRegistration = () => {
    if (readingPytestFile) return;
    setRegistrationError("");
    setTestCodeErrors([]);
    if (!selectedAssignment) {
      setRegistrationError("문제를 등록할 과제를 선택해주세요.");
      setStep(0);
      return;
    }
    const body: RegisterProblemBody = {
      title: title.trim(),
      description,
      inputFormat,
      outputFormat,
      timeLimitMs: Math.round(Number(timeLimit) * 1000),
      memoryLimitMb: Number(memoryLimit),
      resubmitAllowed: resubmission,
      ...(judgeMode === "PYTEST" ? {
        judgeMode,
        publicTestCode: publicTestCode.trim() ? publicTestCode : null,
        hiddenTestCode: hiddenTestCode.trim() ? hiddenTestCode : null,
      } : {
        testcases: testCases.map(({ input, expectedOutput, visibility }) => ({
          input,
          expectedOutput,
          isPublic: visibility === "public",
        })),
      }),
    };
    const errors = validateProblemRegistration(body);
    const [error] = errors;
    if (error) {
      if (body.judgeMode === "PYTEST") {
        setTestCodeErrors(errors.filter(({ field }) => isPytestCodeField(field)));
      }
      if (body.judgeMode !== "PYTEST" || !isPytestCodeField(error.field)) {
        setRegistrationError(error.reason);
      }
      setStep(testConfigurationField(error.field) ? 1 : 0);
      return;
    }
    setPendingRegistration(body);
  };

  const submitRegistration = async () => {
    if (!selectedAssignment || !pendingRegistration || submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const problem = await registerProfessorProblem(selectedAssignment.id, pendingRegistration);
      setPendingRegistration(undefined);
      toast("success", "문제를 등록했어요.");
      const params = new URLSearchParams({
        course: targetCourse,
        assignmentId: String(problem.assignmentId),
        problem: String(problem.id),
      });
      navigate(`${ROUTES.professorClasses}?${params}`, { replace: true });
    } catch (error) {
      const fields = error instanceof ApiError ? error.errors : null;
      const isInlineError = ({ field }: FieldError) =>
        pendingRegistration.judgeMode === "PYTEST" && isPytestCodeField(field);
      setTestCodeErrors(fields?.filter(isInlineError) ?? []);
      setRegistrationError(
        fields?.length
          ? fields.filter((field) => !isInlineError(field)).map(({ reason }) => reason).join(" ")
          : errorMessage(error),
      );
      if (fields?.some(({ field }) => testConfigurationField(field))) setStep(1);
      else if (fields?.some(({ field }) => field === "judgeMode")) setStep(0);
      setPendingRegistration(undefined);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };
  const titleError = showErrors && !title.trim() ? "과제 제목을 입력해주세요" : undefined;
  const descriptionError =
    showErrors && !description.trim() ? "과제 설명을 입력해주세요" : undefined;

  const addTestCase = () => {
    setTestCases((cases) => [
      ...cases,
      { id: nextCaseId, input: "", expectedOutput: "", visibility: "private" },
    ]);
    setNextCaseId((id) => id + 1);
  };
  const updateTestCase = (id: number, changes: Partial<Omit<TestCase, "id">>) => {
    setTestCases((cases) =>
      cases.map((testCase) => (testCase.id === id ? { ...testCase, ...changes } : testCase)),
    );
  };
  const validateProblem = () => {
    if (!title.trim() || !description.trim()) {
      setShowErrors(true);
      toast("error", "과제 제목과 설명을 입력해주세요.");
      return false;
    }
    return true;
  };
  const nextStep = () => {
    if (step === 0 && !validateProblem()) return;
    setStep(step + 1);
  };
  return (
    <ProfessorLayout>
      <PageHeader
        responsive
        eyebrow={course?.name ?? "PROFESSOR"}
        title="새 문제 만들기"
        description={step === 1 && judgeMode === "PYTEST"
          ? "채점에 사용할 pytest 테스트 코드를 입력하세요."
          : STEP_DESCRIPTION[step]}
        actions={
          <Button
            variant="secondary"
            icon={<ArrowLeft size={24} strokeWidth={1.75} />}
            onClick={() => navigate(returnPath)}
          >
            목록으로 돌아가기
          </Button>
        }
      />

      {registrationError && <ErrorMessage>{registrationError}</ErrorMessage>}

      <ProgressStepper
        steps={STEPS}
        current={step}
        label="문제 등록 단계"
        onChange={setStep}
        disabled={submitting || readingPytestFile !== null}
      />

      {step === 0 && (
        <>
          <Card title="기본 정보">
            <div className="grid gap-5">
              <div className="grid gap-5 min-[1000px]:grid-cols-2">
                <Select
                  label="수업"
                  value={targetCourse}
                  options={[
                    { value: "", label: "수업을 선택해주세요" },
                    ...courses.map((item) => ({ value: String(item.id), label: item.name })),
                  ]}
                  error={coursesError || undefined}
                  onChange={(value) => {
                    setTargetCourse(value);
                    setTargetAssignment("");
                    setAssignments([]);
                    setAssignmentsError("");
                  }}
                />
                <Select
                  label="과제"
                  value={targetAssignment}
                  options={[
                    { value: "", label: "과제를 선택해주세요" },
                    ...assignments.map((item) => ({ value: String(item.id), label: item.title })),
                  ]}
                  error={assignmentsError || undefined}
                  help={
                    selectedAssignment
                      ? `과제 마감일 ${formatAssignmentDeadline(selectedAssignment.dueAt, Date.now())}`
                      : "선택한 과제에 문제를 등록합니다."
                  }
                  onChange={setTargetAssignment}
                />
              </div>
              <FormField
                label="문제 제목"
                placeholder="문제 제목을 입력하세요"
                value={title}
                error={titleError}
                onChange={(e) => setTitle(e.target.value)}
              />
              <FormField
                label="문제 설명"
                multiline
                placeholder="문제의 설명을 입력하세요."
                value={description}
                error={descriptionError}
                onChange={(e) => setDescription(e.target.value)}
              />
              <div className="grid gap-5 min-[1000px]:grid-cols-2">
                <FormField
                  label="입력 형식"
                  multiline
                  placeholder={judgeMode === "PYTEST"
                    ? "구현할 함수의 인자를 설명하세요."
                    : "입력값의 형식을 설명하세요."}
                  value={inputFormat}
                  onChange={(e) => setInputFormat(e.target.value)}
                />
                <FormField
                  label="출력 형식"
                  multiline
                  placeholder={judgeMode === "PYTEST"
                    ? "구현할 함수의 반환값을 설명하세요."
                    : "출력값의 형식을 설명하세요."}
                  value={outputFormat}
                  onChange={(e) => setOutputFormat(e.target.value)}
                />
              </div>
            </div>
          </Card>
          <Card title="실행 조건">
            <div className="grid gap-5">
              <Select
                label="채점 방식"
                value={judgeMode}
                options={[
                  { value: "STDIO", label: "입출력 비교 (STDIO)" },
                  { value: "PYTEST", label: "pytest (PYTEST)" },
                ]}
                onChange={(value) => {
                  setJudgeMode(value === "PYTEST" ? "PYTEST" : "STDIO");
                  setRegistrationError("");
                  setTestCodeErrors([]);
                }}
              />
              <div className="flex items-center justify-between gap-4 rounded-[14px] border border-border bg-th-bg px-6 py-[18px]">
                <div>
                  <strong className="block text-base leading-6">채점 언어</strong>
                  <span className="block text-sm leading-5 text-fg-secondary">
                    이 서비스는 Python 과제만 지원합니다.
                  </span>
                </div>
                <Badge tone="info" large>
                  {environment ? `Python ${environment.pythonVersion}` : "Python"}
                </Badge>
              </div>
              <div className="grid gap-2">
                <h3 className="m-0 text-sm font-bold text-fg">사용 가능한 외부 패키지</h3>
                {!judgeEnvironment && (
                  <p role="status" className="m-0 text-sm text-fg-secondary">
                    채점 환경 정보를 불러오는 중이에요.
                  </p>
                )}
                {judgeEnvironment && "error" in judgeEnvironment && (
                  <div className="flex flex-wrap items-center gap-3">
                    <ErrorMessage>{judgeEnvironment.error}</ErrorMessage>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setJudgeEnvironment(undefined);
                        setEnvironmentAttempt((attempt) => attempt + 1);
                      }}
                    >
                      다시 시도
                    </Button>
                  </div>
                )}
                {environment && environment.packages.length > 0 && (
                  <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
                    {environment.packages.map(({ name, version }) => (
                      <li key={name}>
                        <Badge>{`${name} ${version}`}</Badge>
                      </li>
                    ))}
                  </ul>
                )}
                {environment?.packages.length === 0 && (
                  <p className="m-0 text-sm text-fg-secondary">설치된 외부 패키지가 없어요.</p>
                )}
              </div>
              <div className="grid grid-cols-3 gap-5">
                <FormField
                  label="시간 제한 (초)"
                  type="number"
                  min="0.1"
                  max="10"
                  step="0.001"
                  value={timeLimit}
                  onChange={(e) => setTimeLimit(e.target.value)}
                />
                <FormField
                  label="메모리 제한 (MB)"
                  type="number"
                  min="32"
                  max="512"
                  value={memoryLimit}
                  onChange={(e) => setMemoryLimit(e.target.value)}
                />
              </div>
            </div>
          </Card>
        </>
      )}

      {step === 1 && judgeMode === "PYTEST" && (
        <Card
          title="pytest 테스트 코드"
          subtitle="공개·비공개 파일에 최상위 test_ 함수를 하나 이상 작성하세요."
        >
          <p className="m-0 mb-4 text-sm text-fg-secondary">
            학생 함수는 <code>from solution import ...</code>로 가져오세요. 클래스 테스트와{" "}
            <code>parametrize</code>는 지원하지 않아요. 테스트 파일은 각각 UTF-8 기준 64KB까지 등록할 수 있어요.
          </p>
          <div className="grid gap-5 [&_textarea]:font-mono">
            {([
              ["publicTestCode", "공개", publicTestCode],
              ["hiddenTestCode", "비공개", hiddenTestCode],
            ] as const).map(([field, label, code]) => (
              <div key={field} className="grid gap-3">
                <FormField
                  label={`${label} 테스트 코드`}
                  multiline
                  spellCheck={false}
                  value={code}
                  readOnly={readingPytestFile === field}
                  error={testCodeErrors.find((error) => error.field === field)?.reason}
                  onChange={(event) => updatePytestCode(field, event.currentTarget.value)}
                />
                <label className="grid justify-items-start gap-1.5 text-sm font-medium text-fg-secondary">
                  {label} 테스트 파일 (.py)
                  <input
                    type="file"
                    accept=".py"
                    disabled={readingPytestFile !== null}
                    className="max-w-full text-sm file:mr-3 file:cursor-pointer file:rounded-lg file:border file:border-border file:bg-surface file:px-3 file:py-2 file:font-semibold file:text-fg disabled:opacity-60"
                    onChange={(event) => void loadPytestFile(field, event.currentTarget)}
                  />
                </label>
                {readingPytestFile === field && <p role="status" className="m-0 text-sm">파일을 불러오는 중이에요.</p>}
              </div>
            ))}
          </div>
        </Card>
      )}

      {step === 1 && judgeMode === "STDIO" && (
        <Card
          title="등록된 테스트케이스"
          subtitle="채점에 사용할 입력과 기대 출력을 등록하세요."
          action={<Badge tone="info">등록 {testCases.length}개</Badge>}
        >
          {testCases.length === 0 && (
            <div className="mb-5 rounded-xl bg-bg">
              <EmptyState
                title="등록된 테스트케이스가 없습니다"
                description="아래 버튼으로 첫 테스트케이스를 추가하세요."
              />
            </div>
          )}
          <div className="grid gap-5">
            {testCases.map((testCase, index) => (
              <fieldset
                key={testCase.id}
                className="m-0 grid gap-5 rounded-2xl border border-border p-6"
              >
                <legend className="px-2 text-base leading-6 font-bold">케이스 {index + 1}</legend>
                <div className="flex items-end justify-between gap-4">
                  <div className="w-[240px]">
                    <Select
                      label="공개 여부"
                      value={testCase.visibility}
                      onChange={(visibility) => updateTestCase(testCase.id, { visibility })}
                      options={[
                        { value: "private", label: "비공개" },
                        { value: "public", label: "공개" },
                      ]}
                    />
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    aria-label={`케이스 ${index + 1} 삭제`}
                    onClick={() =>
                      setTestCases((cases) => cases.filter((item) => item.id !== testCase.id))
                    }
                  >
                    삭제
                  </Button>
                </div>
                <div className="grid grid-cols-2 gap-5">
                  <FormField
                    label="입력값"
                    multiline
                    spellCheck={false}
                    value={testCase.input}
                    onChange={(e) => updateTestCase(testCase.id, { input: e.target.value })}
                  />
                  <FormField
                    label="기대 출력값"
                    multiline
                    spellCheck={false}
                    value={testCase.expectedOutput}
                    onChange={(e) =>
                      updateTestCase(testCase.id, {
                        expectedOutput: e.target.value,
                      })
                    }
                  />
                </div>
              </fieldset>
            ))}
          </div>
          <div className={testCases.length ? "mt-5" : undefined}>
            <Button
              variant="secondary"
              icon={<Plus size={24} strokeWidth={1.75} />}
              onClick={addTestCase}
            >
              테스트케이스 추가
            </Button>
          </div>
        </Card>
      )}

      {step === 2 && (
        <Card title="제출 정책">
          <PolicyRow title="재제출 허용" description="마감 전까지 여러 번 제출 가능">
            <Toggle checked={resubmission} onChange={setResubmission} label="허용" />
          </PolicyRow>
        </Card>
      )}

      <div className="flex justify-end gap-3">
        {step > 0 && (
          <Button variant="secondary" disabled={submitting || readingPytestFile !== null} onClick={() => setStep(step - 1)}>
            이전
          </Button>
        )}
        {step < STEPS.length - 1 && (
          <Button
            disabled={submitting || readingPytestFile !== null}
            onClick={nextStep}
          >
            다음
          </Button>
        )}
        {step === STEPS.length - 1 && (
          <Button disabled={submitting} onClick={prepareRegistration}>
            문제 등록
          </Button>
        )}
      </div>
      <ConfirmModal
        open={Boolean(pendingRegistration)}
        role="dialog"
        title="문제를 등록할까요?"
        description="선택한 과제에 문제가 등록되면 학생에게 바로 보입니다."
        confirmLabel="문제 등록"
        loading={submitting}
        onConfirm={() => void submitRegistration()}
        onCancel={() => {
          if (!submittingRef.current) setPendingRegistration(undefined);
        }}
      />
    </ProfessorLayout>
  );
}
