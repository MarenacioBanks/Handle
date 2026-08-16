import { useState, useEffect } from 'react';
import { handleRegistry } from '@/lib/handle-registry';
import { validateHandleFormat, normalizeHandle } from '@/lib/handle-validation';
import type { HandleValidationResult, HandleAvailabilityResult } from '@/lib/handle-validation';

/**
 * Hook for real-time handle validation and availability checking
 */
export function useHandleValidation(initialHandle: string = '') {
  const [handle, setHandle] = useState(initialHandle);
  const [validation, setValidation] = useState<HandleValidationResult>({ isValid: true });
  const [availability, setAvailability] = useState<HandleAvailabilityResult | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [networkError, setNetworkError] = useState(false);

  // Debounce timer
  useEffect(() => {
    if (!handle) {
      setValidation({ isValid: false, error: 'Handle is required' });
      setAvailability(null);
      setSuggestions([]);
      setNetworkError(false);
      return;
    }

    // Validate format immediately
    const formatValidation = validateHandleFormat(handle);
    setValidation(formatValidation);

    if (!formatValidation.isValid) {
      setAvailability(null);
      setSuggestions([]);
      setNetworkError(false);
      return;
    }

    // Debounce availability check
    const timer = setTimeout(async () => {
      setIsChecking(true);
      setNetworkError(false);
      try {
        const result = await handleRegistry.checkAvailability(handle);
        setAvailability(result);
        if (result.networkError) {
          setNetworkError(true);
          setSuggestions([]);
        } else if (!result.available && result.suggestions) {
          setSuggestions(result.suggestions);
        } else {
          setSuggestions([]);
        }
      } catch (error) {
        console.error('Error checking handle availability:', error);
        setNetworkError(true);
      } finally {
        setIsChecking(false);
      }
    }, 500); // 500ms debounce

    return () => clearTimeout(timer);
  }, [handle]);

  const updateHandle = (newHandle: string) => {
    setHandle(normalizeHandle(newHandle));
  };

  const selectSuggestion = (suggestion: string) => {
    setHandle(suggestion);
  };

  return {
    handle,
    setHandle: updateHandle,
    validation,
    availability,
    isChecking,
    suggestions,
    selectSuggestion,
    networkError,
    // Allow submission when: format is valid AND handle isn't explicitly taken.
    // When networkError is true, allow submission — server enforces uniqueness on save.
    isValid: validation.isValid && (networkError || availability?.available !== false),
  };
}
