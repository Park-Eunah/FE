import { ROUTES } from "../../routes";
import { clearAuth, getUser } from "../../auth/storage";
import { type ReactNode } from "react";
import { BookOpen, FileText, Flag, Home, Users } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { Sidebar, type MenuItem } from "./Sidebar";
import { SidebarHelpCard } from "./SidebarHelpCard";
import { Topbar } from "./Topbar";


const ICON = { size: 24, strokeWidth: 1.75 } as const;
const MENU: MenuItem[] = [
  { path: ROUTES.professor, label: "홈", icon: <Home {...ICON} /> },
  { path: ROUTES.professorClasses, label: "수업 관리", icon: <Users {...ICON} /> },
  { path: ROUTES.professorProblems, label: "문제 관리", icon: <BookOpen {...ICON} /> },
  { path: ROUTES.professorReview, label: "채점 검토", icon: <Flag {...ICON} /> },
  { path: ROUTES.professorScores, label: "점수 공개", icon: <FileText {...ICON} /> },
];

export interface ProfessorLayoutProps {
  /** 상단 검색창 입력을 받을 때만 넘긴다 */
  onSearch?: (query: string) => void;
  searchPlaceholder?: string;
  children: ReactNode;
}

/** 교수 화면 공통 틀: 학생 화면(StudentLayout)과 같은 Sidebar + Topbar 를 쓴다. 각 교수 화면이 이 틀로 직접 감싼다. */
export function ProfessorLayout({ onSearch, searchPlaceholder, children }: ProfessorLayoutProps) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const user = getUser();
  const name = user?.role === "PROFESSOR" ? user.name?.trim() : undefined;
  // /professor/problems/new 같은 하위 주소에서도 메뉴가 선택되게 한다. 홈은 정확히 같을 때만 선택한다.
  const activePath =
    MENU.map((m) => m.path)
      .filter((p) => pathname === p || (p !== ROUTES.professor && pathname.startsWith(`${p}/`)))
      .sort((a, b) => b.length - a.length)[0] ?? "";
  return (
    <div className="grid min-h-screen grid-cols-[clamp(260px,19vw,384px)_minmax(0,1fr)] max-[1000px]:grid-cols-1">
      <Sidebar
        responsive
        role="professor"
        userInitial={name?.slice(0, 1) || "교"}
        sectionLabel="강의 관리"
        menuItems={MENU}
        activePath={activePath}
        onNavigate={navigate}
        onLogout={() => {
          clearAuth();
          navigate(ROUTES.login);
        }}
        helpCard={<SidebarHelpCard onClick={() => navigate(ROUTES.professorGuide)} />}
      />
      <div className="min-w-0">
        <Topbar
          responsive
          user={{ name: name || "교수 계정", sub: "교수" }}
          hideNotifications
          onSearch={onSearch}
          searchPlaceholder={searchPlaceholder}
        />
        <main className="flex flex-col gap-7 px-14 pt-14 max-[1000px]:px-5 max-[1000px]:pt-8 pb-[72px]">
          {children}
        </main>
      </div>
    </div>
  );
}
