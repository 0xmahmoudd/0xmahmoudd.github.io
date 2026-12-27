import { useEffect, useState } from 'react';

/**
 * Two-click delete confirmation hook so accidental taps never remove content.
 */
export function useArmedAction(timeoutMs = 3500) {
  const [armedKey, setArmedKey] = useState(null);

  useEffect(() => {
    if (!armedKey) return undefined;
    const timer = setTimeout(() => setArmedKey(null), timeoutMs);
    return () => clearTimeout(timer);
  }, [armedKey, timeoutMs]);

  const confirmOrArm = (key, action) => {
    if (armedKey === key) {
      setArmedKey(null);
      action();
    } else {
      setArmedKey(key);
    }
  };

  return {
    armedKey,
    isArmed: (key) => armedKey === key,
    confirmOrArm,
    reset: () => setArmedKey(null),
  };
}
