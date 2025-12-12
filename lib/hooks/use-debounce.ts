import { useState, useEffect } from "react";

/**
 * ⚡ Ultra-fast debounce hook (10ms default for instant feel)
 * Useful for search inputs to reduce API calls while maintaining responsiveness
 */
export function useDebounce<T>(value: T, delay: number = 10): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    // ⚡ Simple setTimeout for compatibility with tests and production
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);

  return debouncedValue;
}

