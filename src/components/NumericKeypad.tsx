interface Props {
  value: string;
  onChange: (v: string) => void;
  onConfirm: () => void;
}

export default function NumericKeypad({ value, onChange, onConfirm }: Props) {
  const handleKey = (key: string) => {
    if (key === 'del') {
      onChange(value.slice(0, -1));
      return;
    }
    if (key === 'ok') {
      if (value.length === 5) onConfirm();
      return;
    }
    if (value.length < 5) {
      onChange(value + key);
    }
  };

  const display = value.padEnd(5, '_').split('').join(' ');

  const keys = [
    ['1', '2', '3'],
    ['4', '5', '6'],
    ['7', '8', '9'],
    ['del', '0', 'ok'],
  ];

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="bg-gray-100 rounded-xl px-[26px] py-[10px] text-[40px] font-mono tracking-widest text-[#0a4b14] border-2 border-green-200 min-w-[220px] text-center">
        {display}
      </div>
      <div className="grid grid-cols-3 gap-[10px]">
        {keys.map((row, ri) =>
          row.map((k) => {
            const isOk = k === 'ok';
            const isDel = k === 'del';
            return (
              <button
                key={`${ri}-${k}`}
                onClick={() => handleKey(k)}
                className={`w-[84px] h-[67px] rounded-[18px] text-[32px] font-bold shadow active:scale-95 transition-transform select-none
                  ${isOk ? 'bg-[#0c6e20] text-white hover:bg-[#0a5a1a]' : ''}
                  ${isDel ? 'bg-red-100 text-red-600 hover:bg-red-200' : ''}
                  ${!isOk && !isDel ? 'bg-white text-gray-800 hover:bg-gray-50 border border-gray-200' : ''}
                `}
              >
                {isDel ? '⌫' : isOk ? '✓' : k}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
