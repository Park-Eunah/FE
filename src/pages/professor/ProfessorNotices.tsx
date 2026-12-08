import { useNavigate } from "react-router-dom";
import { Button, Card, EmptyState, PageHeader, ProfessorLayout } from "../../components";
import { ROUTES } from "../../routes";

export function ProfessorNotices() {
  const navigate = useNavigate();

  return (
    <ProfessorLayout>
      <PageHeader
        responsive
        eyebrow="PROFESSOR · NOTICES"
        title="전체 공지"
        actions={
          <Button variant="secondary" onClick={() => navigate(ROUTES.professor)}>
            홈으로 돌아가기
          </Button>
        }
      />
      <Card title="공지 목록">
        <EmptyState title="표시할 공지가 없어요" />
      </Card>
    </ProfessorLayout>
  );
}
