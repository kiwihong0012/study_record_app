import { useState, useEffect, useCallback, useRef } from 'react';
import { db, getSetting } from './db/database';
import { formatDate, formatTime, minutesSince } from './utils/time';
import { downloadRecordsExcel } from './utils/excel';
import Clock from './components/Clock';
import NumericKeypad from './components/NumericKeypad';
import AbsentList from './components/AbsentList';
import AdminPanel from './components/AdminPanel';
import type { Student, MovementRecord, Reason, AppView } from './types';

const REASONS: { label: string; emoji: string; value: Reason }[] = [
  { label: '화장실', emoji: '🚻', value: '화장실' },
  { label: '물 마시기', emoji: '💧', value: '물 마시기' },
  { label: '상비약 수령', emoji: '💊', value: '상비약 수령' },
  { label: '상담', emoji: '💬', value: '상담' },
  { label: '기타', emoji: '⋯', value: '기타' },
];

export default function App() {
  const [students, setStudents] = useState<Map<string, Student>>(new Map());
  const [records, setRecords] = useState<MovementRecord[]>([]);
  const [studentId, setStudentId] = useState('');
  const [view, setView] = useState<AppView>('main');
  const [foundStudent, setFoundStudent] = useState<Student | null>(null);
  const [existingRecord, setExistingRecord] = useState<MovementRecord | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [storedPin, setStoredPin] = useState<string | null>(null);
  const errorTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 초기 데이터 로드
  useEffect(() => {
    async function init() {
      const [allStudents, allRecords, pin] = await Promise.all([
        db.students.toArray(),
        db.records.where('status').anyOf(['외출중', '미복귀']).toArray(),
        getSetting('pin'),
      ]);
      const map = new Map(allStudents.map((s) => [s.id, s]));
      setStudents(map);
      setRecords(allRecords);
      setStoredPin(pin);
      if (allStudents.length === 0) setView('noStudents');
    }
    init();
  }, []);

  // 1분마다 미복귀 자동 처리 + 외출중 목록 갱신
  useEffect(() => {
    const tick = async () => {
      const today = formatDate(new Date());
      const active = await db.records.where('status').anyOf(['외출중']).toArray();
      const toMark = active.filter((r) => minutesSince(r.departureTime, r.date) >= 60);
      for (const r of toMark) {
        await db.records.update(r.id!, { status: '미복귀' });
      }
      // 오늘 외출중/미복귀 목록 새로고침
      const fresh = await db.records
        .where('status')
        .anyOf(['외출중', '미복귀'])
        .and((r) => r.date === today)
        .toArray();
      setRecords(fresh);
    };
    tick();
    const id = setInterval(tick, 60000);
    return () => clearInterval(id);
  }, []);

  const showError = useCallback((msg: string) => {
    setErrorMsg(msg);
    if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    errorTimerRef.current = setTimeout(() => {
      setErrorMsg('');
      setStudentId('');
    }, 2500);
  }, []);

  const resetToMain = useCallback(() => {
    setView(students.size === 0 ? 'noStudents' : 'main');
    setStudentId('');
    setFoundStudent(null);
    setExistingRecord(null);
    setErrorMsg('');
    setSuccessMsg('');
  }, [students]);

  const handleIdConfirm = useCallback(() => {
    if (studentId.length !== 5) return;
    const s = students.get(studentId);
    if (!s) {
      showError(`❌ "${studentId}" 학번을 찾을 수 없습니다.`);
      return;
    }
    setFoundStudent(s);
    const existing = records.find((r) => r.studentId === studentId);
    if (existing) {
      setExistingRecord(existing);
      setView('alreadyOut');
    } else {
      setView('confirm');
    }
  }, [studentId, students, records, showError]);

  const handleConfirmYes = () => setView('reason');
  const handleConfirmNo = () => resetToMain();

  const handleReason = async (reason: Reason) => {
    if (!foundStudent) return;
    const now = new Date();
    const record: MovementRecord = {
      date: formatDate(now),
      studentId: foundStudent.id,
      reason,
      departureTime: formatTime(now),
      returnTime: null,
      durationMinutes: null,
      status: '외출중',
    };
    const id = await db.records.add(record);
    const saved = { ...record, id: id as number };
    setRecords((prev) => [...prev, saved]);
    setSuccessMsg(`외출이 기록되었습니다. 다녀오세요! 👋`);
    setView('success');
    setTimeout(resetToMain, 3000);
  };

  const processReturn = useCallback(async (record: MovementRecord) => {
    const now = new Date();
    const mins = minutesSince(record.departureTime, record.date);
    const wasOverHour = record.status === '미복귀';
    const newStatus: MovementRecord['status'] = wasOverHour ? '미복귀→복귀' : '정상복귀';
    const updated: Partial<MovementRecord> = {
      returnTime: formatTime(now),
      durationMinutes: mins,
      status: newStatus,
    };
    await db.records.update(record.id!, updated);
    setRecords((prev) => prev.filter((r) => r.id !== record.id));
    setSuccessMsg(
      wasOverHour
        ? `복귀 처리되었습니다. (${mins}분 소요, 미복귀→복귀 기록)`
        : `복귀 처리되었습니다. (${mins}분 소요)`
    );
    setView('success');
    setTimeout(resetToMain, 2500);
  }, [resetToMain]);

  const handleAlreadyOutReturn = () => {
    if (existingRecord) processReturn(existingRecord);
  };

  const handleListReturn = useCallback((record: MovementRecord) => {
    if (window.confirm(`${students.get(record.studentId)?.name ?? record.studentId}님을 복귀 처리하시겠습니까?`)) {
      processReturn(record);
    }
  }, [students, processReturn]);

  const handleDownload = async () => {
    const allRecords = await db.records.toArray();
    if (allRecords.length === 0) {
      alert('기록이 없습니다. 다운로드할 내용이 없습니다.');
      return;
    }
    downloadRecordsExcel(allRecords, students);
  };

  const handleStudentsUpdated = (newStudents: Student[]) => {
    const map = new Map(newStudents.map((s) => [s.id, s]));
    setStudents(map);
    if (view === 'noStudents') setView('admin');
  };

  const handleRecordsCleared = () => {
    setRecords([]);
  };

  if (view === 'admin') {
    return (
      <div className="h-screen flex flex-col">
        <AdminPanel
          onClose={resetToMain}
          onStudentsUpdated={handleStudentsUpdated}
          onRecordsCleared={handleRecordsCleared}
          onDownload={handleDownload}
          storedPin={storedPin}
          onPinSet={(pin) => setStoredPin(pin)}
        />
      </div>
    );
  }

  if (view === 'noStudents') {
    return (
      <div className="h-screen flex flex-col">
        <Clock />
        <div className="flex-1 flex flex-col items-center justify-center gap-6 p-8">
          <p className="text-5xl">📋</p>
          <p className="text-center text-gray-700 font-medium text-lg">
            학생 명단이 등록되지 않았습니다.<br />
            관리자에게 문의하세요.
          </p>
          <button
            onClick={() => setView('admin')}
            className="bg-[#0c6e20] text-white px-8 py-3 rounded-xl font-bold shadow hover:bg-[#0a5a1a]"
          >
            ⚙️ 관리자 메뉴
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-gray-50 overflow-hidden">
      <Clock />

      <div className="flex-1 flex overflow-hidden">
        {/* 왼쪽: 학번 입력 영역 */}
        <div className="flex-1 flex flex-col items-center justify-center p-4 gap-4">
          {view === 'main' && (
            <>
              <p className="text-gray-500 text-base font-medium">학번을 입력하세요</p>
              {errorMsg && (
                <div className="bg-red-100 text-red-700 px-4 py-2 rounded-xl text-sm font-medium w-full text-center max-w-xs">
                  {errorMsg}
                </div>
              )}
              <NumericKeypad
                value={studentId}
                onChange={setStudentId}
                onConfirm={handleIdConfirm}
              />
            </>
          )}

          {view === 'confirm' && foundStudent && (
            <div className="w-full max-w-xs flex flex-col items-center gap-5">
              <p className="text-5xl">👤</p>
              <div className="text-center">
                <p className="text-2xl font-bold text-gray-800">{foundStudent.name}</p>
                <p className="text-gray-500 mt-1 text-[20px]">
                  {foundStudent.grade}학년 {foundStudent.classNum}반 {foundStudent.number}번
                </p>
              </div>
              <p className="text-gray-600 font-medium">맞나요?</p>
              <div className="flex gap-4 w-full">
                <button
                  onClick={handleConfirmNo}
                  className="flex-1 py-[14px] rounded-xl border-2 border-gray-300 text-gray-600 font-bold text-lg"
                >
                  아니오
                </button>
                <button
                  onClick={handleConfirmYes}
                  className="flex-1 py-[14px] rounded-xl bg-[#0c6e20] text-white font-bold text-lg shadow hover:bg-[#0a5a1a]"
                >
                  예
                </button>
              </div>
            </div>
          )}

          {view === 'reason' && (
            <div className="w-full max-w-xs flex flex-col items-center gap-4">
              <p className="text-gray-600 font-medium text-base">외출 사유를 선택하세요</p>
              <div className="grid grid-cols-2 gap-3 w-full">
                {REASONS.map((r) => (
                  <button
                    key={r.value}
                    onClick={() => handleReason(r.value)}
                    className="bg-white border-2 border-green-200 rounded-xl py-4 flex flex-col items-center gap-1 shadow-sm hover:bg-green-50 active:scale-95 transition-transform"
                  >
                    <span className="text-3xl">{r.emoji}</span>
                    <span className="text-[17px] font-bold text-gray-700">{r.label}</span>
                  </button>
                ))}
              </div>
              <button onClick={resetToMain} className="text-gray-400 text-sm underline mt-1">
                취소
              </button>
            </div>
          )}

          {view === 'success' && (
            <div className="w-full max-w-xs flex flex-col items-center gap-4">
              <p className="text-6xl">✅</p>
              <p className="text-center text-gray-700 font-medium text-lg">{successMsg}</p>
            </div>
          )}

          {view === 'alreadyOut' && foundStudent && existingRecord && (
            <div className="w-full max-w-xs flex flex-col items-center gap-5">
              <p className="text-4xl">🔄</p>
              <div className="text-center">
                <p className="text-xl font-bold text-gray-800">{foundStudent.name}</p>
                <p className="text-gray-500 text-sm mt-1">
                  이미 외출 중입니다<br />
                  ({existingRecord.departureTime} · {existingRecord.reason})
                </p>
              </div>
              <p className="text-gray-600 font-medium">복귀하셨나요?</p>
              <div className="flex gap-4 w-full">
                <button
                  onClick={resetToMain}
                  className="flex-1 py-[14px] rounded-xl border-2 border-gray-300 text-gray-600 font-bold"
                >
                  아니오
                </button>
                <button
                  onClick={handleAlreadyOutReturn}
                  className="flex-1 py-[14px] rounded-xl bg-green-600 text-white font-bold shadow hover:bg-green-700"
                >
                  예, 복귀
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 오른쪽: 외출 중 목록 */}
        <div className="w-40 sm:w-48 md:w-56 flex flex-col p-2">
          <AbsentList
            records={records}
            students={students}
            onReturn={handleListReturn}
          />
        </div>
      </div>

      {/* 하단 버튼 */}
      <div className="bg-white border-t border-gray-200 px-4 h-[42px] flex gap-2 items-center">
        <button
          onClick={handleDownload}
          className="flex-1 py-1 bg-[#0c6e20] text-white rounded-lg font-bold text-xs hover:bg-[#0a5a1a] active:bg-[#083d12]"
        >
          📤 기록 출력
        </button>
        <button
          onClick={() => setView('admin')}
          className="flex-1 py-1 bg-gray-700 text-white rounded-lg font-bold text-xs hover:bg-gray-800 active:bg-gray-900"
        >
          ⚙️ 관리자
        </button>
      </div>
    </div>
  );
}
