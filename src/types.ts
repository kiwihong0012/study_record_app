export interface Student {
  id: string; // 학번 (5자리)
  grade: number;
  classNum: number;
  number: number;
  name: string;
}

export type RecordStatus = '외출중' | '정상복귀' | '미복귀' | '미복귀→복귀';

export type Reason = '화장실' | '물 마시기' | '상비약 수령' | '상담' | '기타';

export interface MovementRecord {
  id?: number;
  date: string; // YYYY-MM-DD
  studentId: string;
  reason: Reason;
  departureTime: string; // HH:MM
  returnTime: string | null;
  durationMinutes: number | null;
  status: RecordStatus;
}

export interface ErrorLog {
  id?: number;
  timestamp: string;
  type: string;
  studentId: string | null;
  message: string;
}

export interface Setting {
  key: string;
  value: string;
}

export type AppView =
  | 'main'
  | 'confirm'
  | 'reason'
  | 'success'
  | 'alreadyOut'
  | 'admin'
  | 'pinInput'
  | 'upload'
  | 'noStudents';
