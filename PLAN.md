# Study Log 개발 계획

개인 공부시간 기록·분석 웹앱. React + TypeScript + Vite + Tailwind CSS + Recharts, 데이터는 LocalStorage에 저장.

## 1. 설계 원칙
- **분 단위 저장**: 공부시간은 항상 정수 `minutes`로 저장, 표시할 때만 시간/분으로 변환.
- **날짜는 `YYYY-MM-DD` 문자열(한국 시간 기준)**: `Date`의 로컬 타임존 의존을 피하기 위해 UTC 일수(day number) 기반의 순수 함수로 날짜 연산. "오늘"은 UTC+9로 계산(한국은 DST 없음).
- **주간은 월~일**: `startOfWeek`는 월요일.
- **저장소 추상화**: UI/스토어는 `StudyRepository` 인터페이스(비동기)만 의존. LocalStorage 구현체를 같은 인터페이스의 API/DB 구현체로 교체하면 DB 연동 가능.
- **집계는 순수 함수**: `lib/stats.ts`에 모아 두고 vitest로 경계 조건 검증. 기록이 바뀌면 상태에서 파생(useMemo)되므로 통계가 자동 갱신.
- **기능별 모듈화**: `features/*` (home, calendar, stats, settings) + 공용 `components`, `lib`, `storage`, `store`.

## 2. 데이터 모델
```ts
Subject     { id, name, color, createdAt }
StudyRecord { id, date: 'YYYY-MM-DD', subjectId, minutes, memo, createdAt, updatedAt }
AppData     { version: 1, subjects: Subject[], records: StudyRecord[] }
```
- 항목 삭제 시 해당 항목의 기록도 함께 삭제(확인창에서 건수 안내).
- 설정(테마)은 별도 키로 저장.
- 백업 JSON = `AppData` + `exportedAt`. 복원 시 구조 검증/정제 후 전체 교체(확인창).

## 3. 프로젝트 구조
```
src/
  types/        도메인 타입
  lib/          date(KST), format, stats(집계), csv, backup(검증), id
  storage/      StudyRepository 인터페이스 + localStorage 구현
  store/        StudyProvider (Context + reducer + 영속화)
  hooks/        useTheme 등
  components/   ui(Button, Modal ...), layout(Sidebar, BottomNav), records(폼/목록)
  features/     home, calendar, stats, settings
```

## 4. 구현 단계
1. 프로젝트 세팅 (Vite, TS, Tailwind v4, Vitest)
2. 타입·날짜·포맷·집계·CSV·백업 유틸 + 단위 테스트
3. 저장소와 스토어 (항목/기록 CRUD, 영속화)
4. 공통 UI와 레이아웃 (데스크톱 사이드바, 모바일 하단 내비, 라이트/다크)
5. 홈 → 달력(히트맵) → 통계 → 설정 순으로 화면 구현
6. 테스트(주/월/연 경계, 연속일수, KST 자정 경계, 윤년), 빌드, 오류 검증
7. README 작성

## 5. 기능별 상세
- **홈**: 오늘/이번 주/이번 달/올해/전체 카드, 항목별 누적·비중, 최근 기록 10건, 추가 버튼.
- **달력**: 월 이동, 월~일 그리드, 날짜별 총 시간 + 5단계 히트맵, 날짜 선택 시 기록 목록/추가/수정/삭제.
- **통계**: 일/주/월/연 단위, 기간 프리셋 + 직접 선택, 항목 필터, 항목별 누적 막대(스택), 비중 도넛, 누적 추이, 평균, 공부한 일수, 현재/최장 연속일.
- **설정**: 테마, 공부 항목 관리(색상), JSON 백업/복원, CSV 내보내기, 전체 초기화.

## 6. 경계 조건 (테스트 대상)
- UTC 15:00 이후 = 한국 다음 날 (자정 경계), 연말/연초
- 일요일 vs 월요일 주 경계, 월·연 경계를 걸친 주
- 윤년 2월, 월말 이동(1월 31일 → 다음 달)
- 연속일수: 오늘 미기록 시 어제까지 이어진 연속 유지
