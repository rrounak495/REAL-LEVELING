import { useState, useEffect } from 'react';

/**
 * Custom hook to debounce a rapidly changing value.
 * Commonly used for search inputs to prevent firing queries on every keystroke.
 *
 * @param value The value to debounce.
 * @param delay Milliseconds to wait before updating debounced value.
 */
export function useDebounce<T>(value: T, delay = 350): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);

  return debouncedValue;
}
