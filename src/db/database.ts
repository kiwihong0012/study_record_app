import Dexie, { type Table } from 'dexie';
import type { Student, MovementRecord, ErrorLog, Setting } from '../types';

class StudyHallDB extends Dexie {
  students!: Table<Student>;
  records!: Table<MovementRecord>;
  errorLogs!: Table<ErrorLog>;
  settings!: Table<Setting>;

  constructor() {
    super('StudyHallDB');
    this.version(1).stores({
      students: 'id, grade, classNum, number, name',
      records: '++id, date, studentId, status, departureTime',
      errorLogs: '++id, timestamp, type',
      settings: 'key',
    });
  }
}

export const db = new StudyHallDB();

export async function logError(type: string, message: string, studentId?: string) {
  const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000;
  const cutoff = new Date(Date.now() - THIRTY_DAYS).toISOString();
  await db.errorLogs.where('timestamp').below(cutoff).delete();
  await db.errorLogs.add({
    timestamp: new Date().toISOString(),
    type,
    studentId: studentId ?? null,
    message,
  });
}

export async function getSetting(key: string): Promise<string | null> {
  const s = await db.settings.get(key);
  return s?.value ?? null;
}

export async function setSetting(key: string, value: string) {
  await db.settings.put({ key, value });
}
