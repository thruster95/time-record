/** 'YYYY-MM-DD' (한국 시간 기준 날짜) */
export type DateStr = string;

export interface Subject {
  id: string;
  name: string;
  color: string; // #rrggbb
  /** 앱 사용 이전에 이미 공부한 누적 시간(분). 없으면 0 */
  initialMinutes?: number;
  createdAt: string; // ISO
}

export interface StudyRecord {
  id: string;
  date: DateStr;
  subjectId: string;
  /** 공부시간(분). 항상 정수. */
  minutes: number;
  memo: string;
  createdAt: string;
  updatedAt: string;
}

export interface AppData {
  version: 1;
  subjects: Subject[];
  records: StudyRecord[];
}

export type ThemeMode = 'light' | 'dark' | 'system';
export type Granularity = 'day' | 'week' | 'month' | 'year';

/** 기록 입력값 (id/타임스탬프 제외) */
export interface RecordInput {
  date: DateStr;
  subjectId: string;
  minutes: number;
  memo: string;
}
