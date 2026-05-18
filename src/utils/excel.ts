import * as XLSX from 'xlsx';
import type { Student, MovementRecord } from '../types';

interface ValidationError {
  message: string;
}

export function validateAndParseStudents(file: File): Promise<Student[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target!.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const sheet = workbook.Sheets[workbook.SheetNames[0]!];
        const rows: Record<string, unknown>[] = XLSX.utils.sheet_to_json(sheet, { defval: '' });

        const errors: ValidationError[] = [];
        const requiredCols = ['학번', '학년', '반', '번호', '이름'];
        const firstRow = rows[0] as Record<string, unknown> | undefined;

        if (!firstRow || !requiredCols.every((c) => c in firstRow)) {
          reject(
            new Error(
              `❌ 명단 업로드 실패.\n\n컬럼명 확인: '학번', '학년', '반', '번호', '이름' 5개가 모두 있어야 합니다.`
            )
          );
          return;
        }

        const seenIds = new Map<string, number>();
        const students: Student[] = [];

        rows.forEach((row, idx) => {
          const rowNum = idx + 2;
          const id = String(row['학번'] ?? '').trim();
          const name = String(row['이름'] ?? '').trim();
          const grade = Number(row['학년']);
          const classNum = Number(row['반']);
          const number = Number(row['번호']);

          if (!/^\d{5}$/.test(id)) {
            errors.push({
              message: `${rowNum}번째 행: 학번이 ${id.length}자리(${id || '비어있음'})입니다. 5자리여야 합니다.`,
            });
          } else {
            if (seenIds.has(id)) {
              errors.push({
                message: `${seenIds.get(id)}번째와 ${rowNum}번째 행: 학번 '${id}'이 중복됩니다.`,
              });
            } else {
              seenIds.set(id, rowNum);
            }

            const expectedGrade = parseInt(id[0]!);
            const expectedClass = parseInt(id.slice(1, 3));
            const expectedNumber = parseInt(id.slice(3, 5));
            if (
              expectedGrade !== grade ||
              expectedClass !== classNum ||
              expectedNumber !== number
            ) {
              errors.push({
                message: `${rowNum}번째 행: 학번 '${id}'과 학년/반/번호가 일치하지 않습니다.`,
              });
            }
          }

          if (!name) {
            errors.push({ message: `${rowNum}번째 행: '이름' 칸이 비어있습니다.` });
          }

          if (errors.length === 0 || !errors.some((e) => e.message.startsWith(`${rowNum}번째`))) {
            students.push({ id, grade, classNum, number, name });
          }
        });

        if (errors.length > 0) {
          const detail = errors.map((e) => `- ${e.message}`).join('\n');
          reject(
            new Error(`❌ 명단 업로드 실패. 다음 항목을 수정 후 다시 업로드해주세요.\n\n${detail}`)
          );
          return;
        }

        resolve(students);
      } catch {
        reject(new Error('파일을 읽는 중 오류가 발생했습니다. 엑셀 파일(.xlsx)인지 확인해주세요.'));
      }
    };
    reader.readAsArrayBuffer(file);
  });
}

export function downloadRecordsExcel(records: MovementRecord[], students: Map<string, Student>) {
  if (records.length === 0) return;

  const rows = records.map((r) => {
    const s = students.get(r.studentId);
    return {
      날짜: r.date,
      학년: s?.grade ?? '',
      반: s?.classNum ?? '',
      번호: s?.number ?? '',
      이름: s?.name ?? '',
      학번: r.studentId,
      사유: r.reason,
      외출시각: r.departureTime,
      복귀시각: r.returnTime ?? '-',
      '소요(분)': r.durationMinutes ?? '-',
      상태: r.status,
    };
  });

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, '이동기록');

  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const filename = `record_${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}.xlsx`;

  XLSX.writeFile(wb, filename);
}

export function downloadErrorLogsExcel(
  logs: { timestamp: string; type: string; studentId: string | null; message: string }[]
) {
  const rows = logs.map((l) => ({
    발생시각: l.timestamp,
    유형: l.type,
    관련학번: l.studentId ?? '',
    메시지: l.message,
  }));

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, '오류로그');
  XLSX.writeFile(wb, `error_log_${Date.now()}.xlsx`);
}
