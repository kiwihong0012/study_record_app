import { minutesSince } from '../utils/time';
import type { MovementRecord, Student } from '../types';

interface Props {
  records: MovementRecord[];
  students: Map<string, Student>;
  onReturn: (record: MovementRecord) => void;
}

export default function AbsentList({ records, students, onReturn }: Props) {
  const active = records.filter((r) => r.status === '외출중' || r.status === '미복귀');

  return (
    <div className="flex flex-col h-full">
      <div className="bg-[#187e16] text-white text-center py-2 font-bold text-base rounded-t-lg">
        외출 중 ({active.length})
      </div>
      <div className="flex-1 overflow-y-auto divide-y divide-gray-100 bg-white rounded-b-lg shadow">
        {active.length === 0 && (
          <div className="text-center text-gray-400 py-8 text-sm">외출 중인 학생 없음</div>
        )}
        {active.map((r) => {
          const s = students.get(r.studentId);
          const mins = minutesSince(r.departureTime, r.date);
          const overHour = mins >= 60;
          return (
            <button
              key={r.id}
              onClick={() => onReturn(r)}
              className={`w-full text-left px-3 py-2 hover:bg-green-50 active:bg-green-100 transition-colors
                ${overHour ? 'bg-red-50' : ''}`}
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-gray-800 text-sm">{s?.name ?? r.studentId}</span>
                <span className={`text-xs font-semibold ${overHour ? 'text-red-600' : 'text-[#0c6e20]'}`}>
                  {overHour ? `⚠️ ${mins}분` : `${mins}분`}
                </span>
              </div>
              <div className="text-xs text-gray-500">
                {r.reason} · {r.departureTime}~
              </div>
              {r.status === '미복귀' && (
                <span className="text-xs text-red-500 font-medium">미복귀 처리됨</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
