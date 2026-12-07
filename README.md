# Study Log

개인 공부시간을 기록하고 분석하는 웹앱. React + TypeScript + Vite + Tailwind CSS + Recharts, 데이터는 브라우저 LocalStorage에 저장됩니다.

## 실행 방법
```bash
npm install
npm run dev        # 개발 서버 (http://localhost:5173)
npm run build      # 타입 검사 + 프로덕션 빌드 (dist/)
npm run preview    # 빌드 결과 미리보기
npm test           # 단위 테스트 (날짜 경계, 집계, 연속일수, CSV/백업)
npm run typecheck  # 타입 검사만
```
Node.js 20 이상 권장.

## 주요 기능
- **홈**: 오늘/이번 주(월~일)/이번 달/올해/전체 누적, 항목별 누적·비중, 최근 기록, 공부시간 추가
- **달력**: 월 이동, 날짜별 총 시간 + 5단계 히트맵, 날짜 선택 시 기록 조회·추가·수정·삭제
- **통계**: 일/주/월/연 그래프(항목별 스택), 기간 프리셋/직접 선택, 항목 필터, 비중 도넛, 누적 추이, 일 평균·공부한 날 평균, 공부한 일수, 현재/최장 연속일
- **설정**: 라이트/다크/시스템 테마, 공부 항목 추가·수정·삭제(색상), JSON 백업·복원, CSV 내보내기, 전체 초기화
- 데스크톱은 사이드바, 모바일은 하단 내비게이션

## 설계 메모
- 공부시간은 **분(정수)** 으로 저장하고 화면에서만 "시간 분"으로 변환합니다.
- 날짜는 **한국 시간 기준 `YYYY-MM-DD` 문자열**입니다. 날짜 연산은 UTC 일수로 처리해 브라우저 타임존/DST와 무관하며, "오늘"은 UTC+9로 계산합니다. 자정이 지나면 화면이 자동 갱신됩니다.
- 주간 집계는 **월요일 시작**입니다.
- 통계는 저장된 기록에서 매번 파생(`useMemo`)되므로, 기록을 수정·삭제하면 모든 화면이 자동 갱신됩니다.
- 앱 사용 이전의 누적 공부시간은 항목별 `initialMinutes`(설정 > 공부 항목)로 입력하며, 홈의 전체 누적·항목별 누적에만 합산됩니다(날짜가 없어 기간 통계·달력에는 포함되지 않음).
- 공부 항목을 삭제하면 해당 항목의 기록도 함께 삭제됩니다(확인창에서 건수 안내).
- 백업 복원은 형식을 검증·정제(잘못된 날짜, 없는 항목 참조, 0분 이하 기록 제외)한 뒤 전체 교체합니다.

## 프로젝트 구조
```
src/
  types/          도메인 타입 (Subject, StudyRecord, AppData ...)
  lib/            순수 로직: date(KST/주·월 계산), format, stats(집계·연속일수), csv, backup, id, download
                  *.test.ts  단위 테스트
  storage/        StudyRepository 인터페이스 + LocalStorage 구현 (교체 지점)
  store/          StudyProvider: 상태(reducer) + 영속화 + CRUD 액션
  hooks/          useTheme, useToday
  components/
    ui/           Button, Card, Modal, Segmented, ConfirmProvider, Icons
    layout/       AppShell(사이드바/하단 내비), nav
    records/      RecordEditor(추가/수정 모달), RecordList
  features/
    home/ calendar/ stats/ settings/   탭별 화면
```

## 데이터베이스로 확장하기
`src/storage/repository.ts`의 `StudyRepository`(`load/save/clear`, 비동기)를 구현하는 클래스(예: REST API, IndexedDB, Supabase)를 만들고
`src/storage/localStorageRepository.ts`의 `studyRepository` export만 교체하면 됩니다. UI와 스토어는 변경이 필요 없습니다.
기록 단위 API로 바꾸려면 `store/StudyContext.tsx`의 액션(`addRecord` 등)에서 repository 메서드를 호출하도록 확장하세요.

## 새 기능 추가
1. 집계/로직은 `lib/`에 순수 함수로 작성하고 테스트를 추가
2. 화면은 `features/<name>/`에 만들고 `components/layout/nav.ts`와 `App.tsx`에 탭 등록

## GitHub Pages 배포
`main` 브랜치에 push하면 `.github/workflows/deploy.yml`이 테스트 → 빌드 → 배포를 자동으로 수행합니다.
저장소 Settings → Pages → Source를 **GitHub Actions**로 설정해야 합니다. 주소: `https://<사용자명>.github.io/<저장소이름>/`
