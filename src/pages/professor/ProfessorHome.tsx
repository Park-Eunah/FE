import { HOME_COURSES } from "../../mocks/professor";
import { ROUTES } from "../../routes";
import { ArrowRight, BookOpen, Check } from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  Button,
  ProfessorLayout,
  Card,
  IndexChip,
  ListRow,
  PageHeader,
  ProgressRing,
  StatCard,
} from "../../components";
import { readProfessorClasses } from "./professorClassData";
import {
  getAssignmentStatus,
  readProfessorAssignments,
  useAssignmentClock,
} from "./professorAssignments";

const ICON = { size: 24, strokeWidth: 1.75 } as const;

export function ProfessorHome() {
  const navigate = useNavigate();
  const classes = readProfessorClasses();
  const assignments = readProfessorAssignments();
  const now = useAssignmentClock(assignments);
  const active = assignments.filter(
    (assignment) => getAssignmentStatus(assignment, now) === "PUBLISHED",
  );
  const submissionRate = (items: typeof assignments) => {
    const capacity = items.reduce((sum, item) => sum + item.total, 0);
    return capacity
      ? Math.round((items.reduce((sum, item) => sum + item.submitted, 0) / capacity) * 100)
      : 0;
  };

  return (
    <ProfessorLayout>
      <PageHeader
        responsive
        eyebrow="2025년 봄학기"
        title="안녕하세요, 박서연 교수님"
        description="수업과 과제 운영 현황을 확인하고 필요한 업무를 이어가세요."
      />

      <div className="grid gap-4 min-[1000px]:grid-cols-2">
        <StatCard
          wrapValue
          icon={<BookOpen {...ICON} />}
          label="내 수업"
          value={classes.length}
          aria-label="수업 관리로 이동"
          onClick={() => navigate(ROUTES.professorClasses)}
        />
        <StatCard
          wrapValue
          tone="green"
          icon={<Check {...ICON} />}
          label="평균 제출률"
          value={active.length ? `${submissionRate(active)}%` : "—"}
          sub="진행 과제 기준"
          aria-label="문제 관리로 이동"
          onClick={() => navigate(ROUTES.professorProblems)}
        />
      </div>

      <Card
        padding="table"
        title="수업 현황"
        subtitle="담당 수업의 수강생과 과제 제출률을 확인하세요."
        action={
          <Button variant="link" type="button" onClick={() => navigate(ROUTES.professorClasses)}>
            전체 수업
            <ArrowRight size={24} strokeWidth={1.75} />
          </Button>
        }
      >
        {HOME_COURSES.map(({ id, tone }) => {
          const course = classes.find((item) => item.id === id);
          if (!course) return null;
          const activeProblems = active.filter((item) => item.classId === course.id);
          return (
            <ListRow
              keyboardNavigation
              preserveTrailingWidth
              key={course.id}
              leading={<IndexChip tone={tone}>{course.code.split("-")[0]}</IndexChip>}
              title={course.title}
              subtitle={course.term}
              onClick={() =>
                navigate(`${ROUTES.professorClasses}?course=${encodeURIComponent(course.id)}`)
              }
              trailing={
                <>
                  <span className="w-24">
                    <small className="block text-sm leading-5 text-fg-secondary">수강생</small>
                    <b className="text-base leading-6">{course.count}명</b>
                  </span>
                  <span className="w-28">
                    <small className="block text-sm leading-5 text-fg-secondary">
                      진행 중 과제
                    </small>
                    <b className="text-base leading-6">
                      {activeProblems.length ? `${activeProblems.length}개` : "없음"}
                    </b>
                  </span>
                  <span className="flex items-center gap-3">
                    <small className="text-sm leading-5 text-fg-secondary">제출률</small>
                    <span className="grid w-14 place-items-center">
                      {activeProblems.length ? (
                        <ProgressRing percent={submissionRate(activeProblems)} />
                      ) : (
                        "—"
                      )}
                    </span>
                  </span>
                </>
              }
            />
          );
        })}
      </Card>

    </ProfessorLayout>
  );
}
