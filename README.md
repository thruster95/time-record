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

## 클라우드 동기화 (선택, 무료)
[Supabase](https://supabase.com) 무료 플랜을 쓰면 같은 계정으로 로그인한 기기끼리 데이터가 자동으로 합쳐집니다. 설정하지 않으면 지금처럼 로컬(브라우저) 전용으로 동작합니다.

1. Supabase에서 New project 생성
2. **SQL Editor**에 [supabase/schema.sql](supabase/schema.sql) 내용을 붙여 넣고 Run (테이블 + 본인 데이터만 접근하는 보안 정책 생성)
3. **Project Settings → API**에서 *Project URL*과 *anon public* 키 확인
4. **Authentication → Providers → Email**에서 `Confirm email`을 끄면 가입 즉시 로그인됩니다(개인용 권장). 켜 둘 경우 **Authentication → URL Configuration**의 *Site URL*을 배포 주소(`https://<사용자명>.github.io/<저장소>/`)로 설정
5. 로컬 개발: `.env.example`을 `.env.local`로 복사해 값 입력 후 `npm run dev`
6. GitHub Pages: 저장소 **Settings → Secrets and variables → Actions → Variables**에 `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` 추가 후 다시 배포
7. 앱의 설정 탭 → 클라우드 동기화에서 회원가입/로그인

동작 방식
- 항목/기록마다 id와 수정시각을 두고, 같은 항목을 양쪽에서 고쳤다면 **더 나중에 수정한 쪽**이 이깁니다. 삭제도 전파됩니다(삭제 표식 보관).
- 변경 후 약 1.5초, 앱을 다시 볼 때, 1분 주기로 동기화합니다. 오프라인이면 로컬에 저장해 두었다가 연결되면 올립니다.
- 처음 로그인하면 이 기기의 기존 데이터가 계정으로 올라갑니다. 설치 직후 기본 데이터뿐인 기기는 비우고 클라우드 데이터를 받습니다.
- anon 키는 공개되어도 되는 키이며, 데이터 보호는 Row Level Security 정책이 담당합니다. 기기 시계가 크게 어긋나면 "나중에 수정한 쪽" 판단이 틀릴 수 있습니다.

## 공부시간 공유 ("함께" 탭, 선택)
클라우드 동기화를 설정한 뒤, 가입자끼리 일별 공부시간을 서로 볼 수 있습니다.

1. Supabase **SQL Editor**에 [supabase/share.sql](supabase/share.sql)을 붙여 넣고 Run (한 번만, `schema.sql` 실행 후)
2. 앱 **설정 → 클라우드 동기화 → 공부시간 공유**에서 닉네임을 정하고 **공유 켜기**
3. **함께** 탭에서 공유 중인 사람들의 이번 주 순위, 오늘/이번 달/전체 누적, 연속일수, 최근 14일을 확인

개인정보
- 공유되는 것은 닉네임, **공부 항목의 이름·색·시작 전 누적, 항목별 날짜별 공부시간**입니다. 메모와 개별 기록은 올라가지 않습니다. "함께" 탭에서 항목 칩으로 전체/항목별 비교를 할 수 있습니다(이름이 같은 항목끼리 묶임).
- `supabase/share.sql` 파일을 **열어서 내용 전체를 복사**해 SQL Editor에 붙여 넣고 Run 하세요(파일 이름이 아님). 이전 버전을 이미 실행했어도 다시 실행하면 됩니다.
- 공유는 **본인이 켠 경우에만** 보이며, 끄면 올려 둔 일별 데이터가 삭제됩니다. 접근 제어는 Supabase RLS 정책이 담당합니다.
- 회원가입이 열려 있으면 가입한 누구나 공유 중인 기록을 볼 수 있습니다. 가까운 사람끼리만 쓰려면 Supabase에서 새 가입을 막으세요.
