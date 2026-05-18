import { useState } from 'react';

interface Props {
  onSuccess: (pin?: string) => void;
  onCancel: () => void;
  storedPin: string | null;
  isSettingPin?: boolean;
}

export default function PinInput({ onSuccess, onCancel, storedPin, isSettingPin }: Props) {
  const [pin, setPin] = useState('');
  const [confirm, setConfirm] = useState('');
  const [step, setStep] = useState<'enter' | 'confirm'>('enter');
  const [error, setError] = useState('');

  const handleKey = (k: string) => {
    setError('');
    if (k === 'del') {
      if (step === 'enter') setPin((p) => p.slice(0, -1));
      else setConfirm((p) => p.slice(0, -1));
      return;
    }
    if (step === 'enter') {
      const next = pin + k;
      if (next.length > 4) return;
      setPin(next);
      if (next.length === 4) {
        if (isSettingPin) {
          setStep('confirm');
        } else {
          if (next === storedPin) {
            onSuccess();
          } else {
            setError('PIN이 올바르지 않습니다.');
            setPin('');
          }
        }
      }
    } else {
      const next = confirm + k;
      if (next.length > 4) return;
      setConfirm(next);
      if (next.length === 4) {
        if (next === pin) {
          onSuccess(pin);
        } else {
          setError('PIN이 일치하지 않습니다. 다시 입력해주세요.');
          setPin('');
          setConfirm('');
          setStep('enter');
        }
      }
    }
  };

  const current = step === 'enter' ? pin : confirm;
  const title = isSettingPin
    ? step === 'enter'
      ? 'PIN 설정 (4자리 숫자)'
      : 'PIN 확인 (다시 입력)'
    : '관리자 PIN 입력';

  return (
    <div className="flex flex-col items-center gap-6 p-6">
      <h2 className="text-xl font-bold text-gray-800">{title}</h2>
      <div className="flex gap-3">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className={`w-12 h-12 rounded-full border-2 flex items-center justify-center text-xl
              ${i < current.length ? 'bg-[#0c6e20] border-[#0c6e20] text-white' : 'bg-gray-100 border-gray-300 text-gray-300'}`}
          >
            {i < current.length ? '●' : '○'}
          </div>
        ))}
      </div>
      {error && <p className="text-red-500 text-sm font-medium">{error}</p>}
      <div className="grid grid-cols-3 gap-2">
        {[['1','2','3'],['4','5','6'],['7','8','9'],['del','0','']].map((row, ri) =>
          row.map((k, ki) => {
            if (k === '') return <div key={`${ri}-${ki}`} />;
            return (
              <button
                key={`${ri}-${k}`}
                onClick={() => handleKey(k)}
                className={`w-16 h-14 rounded-xl text-xl font-bold shadow active:scale-95 transition-transform
                  ${k === 'del' ? 'bg-red-100 text-red-600 hover:bg-red-200' : 'bg-white border border-gray-200 text-gray-800 hover:bg-gray-50'}`}
              >
                {k === 'del' ? '⌫' : k}
              </button>
            );
          })
        )}
      </div>
      <button onClick={onCancel} className="text-gray-400 text-sm underline mt-2">
        취소
      </button>
    </div>
  );
}
