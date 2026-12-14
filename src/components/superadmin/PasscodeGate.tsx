import { useEffect, useRef, useState } from 'react';
import { Lock } from 'lucide-react';

interface PasscodeGateProps {
  onUnlock: () => void;
}

const REQUIRED_PASSCODE = '1245';

export function PasscodeGate({ onUnlock }: PasscodeGateProps) {
  const [digits, setDigits] = useState<string[]>(['', '', '', '']);
  const [error, setError] = useState(false);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    inputRefs.current[0]?.focus();
  }, []);

  const verifyCode = (nextDigits: string[]) => {
    const joined = nextDigits.join('');
    if (joined.length === 4) {
      if (joined === REQUIRED_PASSCODE) {
        setError(false);
        onUnlock();
      } else {
        setError(true);
        window.setTimeout(() => {
          setDigits(['', '', '', '']);
          inputRefs.current[0]?.focus();
        }, 360);
      }
    }
  };

  const handleDigitChange = (index: number, rawValue: string) => {
    const cleaned = rawValue.replace(/\D/g, '');
    if (!cleaned) {
      const next = [...digits];
      next[index] = '';
      setDigits(next);
      setError(false);
      return;
    }

    if (cleaned.length >= 4) {
      const next = cleaned.slice(0, 4).split('');
      setDigits(next);
      setError(false);
      verifyCode(next);
      return;
    }

    const next = [...digits];
    next[index] = cleaned.slice(-1);
    setDigits(next);
    setError(false);

    if (index < 3) {
      inputRefs.current[index + 1]?.focus();
    }
    verifyCode(next);
  };

  const handleKeyDown = (index: number, key: string) => {
    if (key === 'Backspace' && !digits[index] && index > 0) {
      const next = [...digits];
      next[index - 1] = '';
      setDigits(next);
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleKeypadTap = (val: string) => {
    if (val === 'clear') {
      setDigits(['', '', '', '']);
      setError(false);
      inputRefs.current[0]?.focus();
      return;
    }
    if (val === 'back') {
      const lastFilled = [...digits].reverse().findIndex((d) => d !== '');
      if (lastFilled === -1) return;
      const idx = 3 - lastFilled;
      const next = [...digits];
      next[idx] = '';
      setDigits(next);
      setError(false);
      inputRefs.current[idx]?.focus();
      return;
    }
    const firstEmpty = digits.findIndex((d) => d === '');
    if (firstEmpty === -1) return;
    handleDigitChange(firstEmpty, val);
  };

  return (
    <div className="superadmin-theme min-h-screen bg-[#f5f5f7] text-[#1d1d1f] flex flex-col">
      <header className="h-[44px] bg-black text-white">
        <div className="mx-auto flex h-full max-w-[1200px] items-center px-4 text-[13px]">
          <span className="font-semibold text-white whitespace-nowrap">Menuslip</span>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-8">
        <div className="w-full max-w-[360px] rounded-[18px] border border-[#e0e0e0] bg-white px-6 py-8 text-center">
          <div className="mx-auto flex h-[40px] w-[40px] items-center justify-center rounded-full bg-[#f5f5f7] text-[#1d1d1f]">
            <Lock className="h-4 w-4" aria-hidden="true" />
          </div>

          <h1 className="sa-display mt-3.5 text-[24px] leading-[1.15] font-semibold tracking-[-0.015em] text-[#1d1d1f]">
            Passcode
          </h1>

          <div className="mt-6 flex items-center justify-center gap-2.5">
            {digits.map((digit, idx) => (
              <input
                key={idx}
                ref={(el) => {
                  inputRefs.current[idx] = el;
                }}
                type="password"
                inputMode="numeric"
                maxLength={4}
                autoComplete="one-time-code"
                aria-label={`Digit ${idx + 1}`}
                value={digit}
                onChange={(e) => handleDigitChange(idx, e.target.value)}
                onKeyDown={(e) => handleKeyDown(idx, e.key)}
                className={`h-[52px] w-[52px] rounded-[11px] bg-[#fafafc] text-center text-[22px] font-semibold tabular-nums text-[#1d1d1f] transition-colors ${
                  error
                    ? 'border-2 border-[#1d1d1f]'
                    : digit
                    ? 'border-2 border-[#0071e3] bg-white'
                    : 'border border-[#e0e0e0]'
                }`}
              />
            ))}
          </div>

          <div className="mt-3 min-h-[20px]">
            {error && (
              <p role="alert" className="text-[13px] font-semibold text-[#1d1d1f]">
                Incorrect passcode
              </p>
            )}
          </div>

          <div className="mx-auto mt-3 grid max-w-[240px] grid-cols-3 gap-2">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'clear', '0', 'back'].map(
              (key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleKeypadTap(key)}
                  className="sa-press flex h-[48px] items-center justify-center rounded-full border border-[#e0e0e0] bg-[#fafafc] text-[17px] tabular-nums text-[#1d1d1f] cursor-pointer hover:bg-[#f5f5f7]"
                >
                  {key === 'clear' ? (
                    <span className="text-[12px] text-[#7a7a7a]">Clear</span>
                  ) : key === 'back' ? (
                    <span className="text-[12px] text-[#7a7a7a]">Del</span>
                  ) : (
                    key
                  )}
                </button>
              )
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
