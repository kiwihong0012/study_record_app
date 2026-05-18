import { useRef, useState } from 'react';
import { db, logError, setSetting } from '../db/database';
import { validateAndParseStudents, downloadErrorLogsExcel } from '../utils/excel';
import PinInput from './PinInput';
import type { Student } from '../types';

interface Props {
  onClose: () => void;
  onStudentsUpdated: (students: Student[]) => void;
  onRecordsCleared: () => void;
  onDownload: () => void;
  storedPin: string | null;
  onPinSet: (pin: string) => void;
}

type AdminView = 'menu' | 'pin' | 'pinSetup' | 'upload' | 'clearConfirm';

export default function AdminPanel({
  onClose,
  onStudentsUpdated,
  onRecordsCleared,
  onDownload,
  storedPin,
  onPinSet,
}: Props) {
  const [view, setView] = useState<AdminView>(storedPin ? 'menu' : 'pinSetup');
  const [pinUnlocked, setPinUnlocked] = useState(false);
  const [pendingAction, setPendingAction] = useState<'upload' | 'clear' | 'log' | null>(null);
  const [uploadError, setUploadError] = useState('');
  const [uploadSuccess, setUploadSuccess] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const requirePin = (action: 'upload' | 'clear' | 'log') => {
    if (pinUnlocked) {
      executeAction(action);
    } else {
      setPendingAction(action);
      setView('pin');
    }
  };

  const executeAction = (action: 'upload' | 'clear' | 'log') => {
    if (action === 'upload') setView('upload');
    if (action === 'clear') setView('clearConfirm');
    if (action === 'log') handleLogDownload();
  };

  const handlePinSuccess = (newPin?: string) => {
    if (view === 'pinSetup' && newPin) {
      setSetting('pin', newPin).then(() => onPinSet(newPin));
      setView('menu');
      return;
    }
    setPinUnlocked(true);
    setView('menu');
    if (pendingAction) {
      executeAction(pendingAction);
      setPendingAction(null);
    }
  };

  const handleLogDownload = async () => {
    const logs = await db.errorLogs.toArray();
    if (logs.length === 0) {
      alert('저장된 오류 로그가 없습니다.');
      return;
    }
    downloadErrorLogsExcel(logs);
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');
    setUploadSuccess('');
    try {
      const students = await validateAndParseStudents(file);
      await db.students.clear();
      await db.students.bulkAdd(students);
      onStudentsUpdated(students);
      setUploadSuccess(`✅ 명단 업로드 완료! 총 ${students.length}명이 등록되었습니다.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setUploadError(msg);
      await logError('UPLOAD_ERROR', msg);
    }
    e.target.value = '';
  };

  const handleClear = async () => {
    await db.records.clear();
    onRecordsCleared();
    setView('menu');
  };

  if (view === 'pinSetup') {
    return (
      <div className="flex flex-col h-full bg-gray-50">
        <Header title="PIN 초기 설정" onClose={onClose} />
        <div className="flex-1 flex items-center justify-center">
          <PinInput
            onSuccess={handlePinSuccess}
            onCancel={onClose}
            storedPin={null}
            isSettingPin
          />
        </div>
        <div className="p-4 text-xs text-gray-400 text-center">
          PIN을 잊으면: 안드로이드 설정 → 크롬 → 사이트 데이터 삭제 후 재설치
        </div>
      </div>
    );
  }

  if (view === 'pin') {
    return (
      <div className="flex flex-col h-full bg-gray-50">
        <Header title="관리자 인증" onClose={() => { setView('menu'); setPendingAction(null); }} />
        <div className="flex-1 flex items-center justify-center">
          <PinInput
            onSuccess={handlePinSuccess}
            onCancel={() => { setView('menu'); setPendingAction(null); }}
            storedPin={storedPin}
          />
        </div>
      </div>
    );
  }

  if (view === 'upload') {
    return (
      <div className="flex flex-col h-full bg-gray-50">
        <Header title="명단 업로드" onClose={() => { setView('menu'); setUploadError(''); setUploadSuccess(''); }} />
        <div className="flex-1 p-6 flex flex-col gap-4 overflow-y-auto">
          <p className="text-gray-600 text-sm">
            학생 명단 엑셀 파일(.xlsx)을 선택하세요.<br />
            기존 명단은 완전히 교체됩니다.
          </p>
          <div className="bg-white rounded-xl border-2 border-dashed border-blue-300 p-6 text-center">
            <p className="text-4xl mb-2">📋</p>
            <p className="text-gray-500 text-sm mb-4">student_list_2026.xlsx</p>
            <button
              onClick={() => fileRef.current?.click()}
              className="bg-blue-600 text-white px-6 py-3 rounded-xl font-bold hover:bg-blue-700 active:bg-[#187e16]"
            >
              파일 선택
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx"
              className="hidden"
              onChange={handleUpload}
            />
          </div>
          {uploadError && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-red-700 text-sm whitespace-pre-line">
              {uploadError}
            </div>
          )}
          {uploadSuccess && (
            <div className="bg-green-50 border border-green-200 rounded-xl p-4 text-green-700 font-medium">
              {uploadSuccess}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (view === 'clearConfirm') {
    return (
      <div className="flex flex-col h-full bg-gray-50">
        <Header title="기록 초기화" onClose={() => setView('menu')} />
        <div className="flex-1 flex flex-col items-center justify-center gap-6 p-6">
          <p className="text-5xl">🗑️</p>
          <p className="text-center text-gray-700 font-medium leading-relaxed">
            이동 기록을 모두 삭제합니다.<br />
            <span className="text-red-500 font-bold">이 작업은 되돌릴 수 없습니다.</span><br />
            학생 명단은 유지됩니다.
          </p>
          <div className="flex gap-4">
            <button
              onClick={() => setView('menu')}
              className="px-8 py-3 rounded-xl border-2 border-gray-300 text-gray-600 font-bold"
            >
              취소
            </button>
            <button
              onClick={handleClear}
              className="px-8 py-3 rounded-xl bg-red-500 text-white font-bold hover:bg-red-600 active:bg-red-700"
            >
              초기화
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-gray-50">
      <Header title="관리자 메뉴" onClose={onClose} />
      <div className="flex-1 p-4 flex flex-col gap-3 overflow-y-auto">
        <MenuButton
          icon="📤"
          label="기록 출력"
          desc="PIN 없이 즉시 엑셀 다운로드"
          onClick={onDownload}
          color="blue"
        />
        <div className="border-t border-gray-200 pt-3">
          <p className="text-xs text-gray-400 mb-2 px-1">🔒 아래 기능은 PIN 인증 필요</p>
          <div className="flex flex-col gap-3">
            <MenuButton
              icon="📋"
              label="명단 업로드"
              desc="새 엑셀로 학생 명단 교체"
              onClick={() => requirePin('upload')}
              color="green"
            />
            <MenuButton
              icon="🗑️"
              label="기록 초기화"
              desc="이동 기록만 삭제 (명단 유지)"
              onClick={() => requirePin('clear')}
              color="red"
            />
            <MenuButton
              icon="📝"
              label="오류 로그 다운로드"
              desc="30일 이내 오류 로그 엑셀로 다운로드"
              onClick={() => requirePin('log')}
              color="gray"
            />
          </div>
        </div>
        {storedPin && (
          <button
            onClick={() => setView('pinSetup')}
            className="mt-2 text-sm text-gray-400 underline text-center"
          >
            PIN 변경
          </button>
        )}
      </div>
    </div>
  );
}

function Header({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <div className="bg-[#187e16] text-white px-4 py-3 flex items-center justify-between">
      <span className="font-bold text-lg">{title}</span>
      <button onClick={onClose} className="text-2xl leading-none hover:text-gray-200">✕</button>
    </div>
  );
}

function MenuButton({
  icon, label, desc, onClick, color,
}: {
  icon: string;
  label: string;
  desc: string;
  onClick: () => void;
  color: 'blue' | 'green' | 'red' | 'gray';
}) {
  const colors: Record<string, string> = {
    blue: 'border-green-200 hover:bg-green-50',
    green: 'border-green-200 hover:bg-green-50',
    red: 'border-red-200 hover:bg-red-50',
    gray: 'border-gray-200 hover:bg-gray-100',
  };
  return (
    <button
      onClick={onClick}
      className={`w-full bg-white rounded-xl border-2 px-4 py-3 flex items-center gap-3 text-left shadow-sm active:scale-95 transition-transform ${colors[color]}`}
    >
      <span className="text-2xl">{icon}</span>
      <div>
        <div className="font-bold text-gray-800">{label}</div>
        <div className="text-xs text-gray-500">{desc}</div>
      </div>
    </button>
  );
}
