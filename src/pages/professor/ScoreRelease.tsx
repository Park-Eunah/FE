import { Card, EmptyState, PageHeader, ProfessorLayout } from "../../components";

export function ScoreRelease() {
  return (
    <ProfessorLayout>
      <PageHeader responsive eyebrow="PROFESSOR · SCORE RELEASE" title="점수 공개" />
      <Card>
        <EmptyState title="공개할 점수 정보를 제공하지 않아요" />
      </Card>
    </ProfessorLayout>
  );
}
