import { Card, EmptyState, PageHeader, ProfessorLayout } from "../../components";

export function GradingReview() {
  return (
    <ProfessorLayout>
      <PageHeader responsive eyebrow="PROFESSOR · GRADING REVIEW" title="채점 검토" />
      <Card>
        <EmptyState title="채점 검토 데이터를 제공하지 않아요" />
      </Card>
    </ProfessorLayout>
  );
}
