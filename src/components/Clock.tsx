import { useState, useEffect } from 'react';
import { formatDateDisplay, formatTime } from '../utils/time';

export default function Clock() {
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="bg-[#187e16] text-white px-4 py-2 flex items-center justify-between min-h-[46px]">
      <span className="text-[23px] font-medium">{formatDateDisplay(now)}</span>
      <span className="text-[35px] font-bold tabular-nums leading-none">{formatTime(now)}</span>
    </div>
  );
}
