/**
 * Handle Validation and Registry
 * Comprehensive validation rules for user handles
 */

export interface HandleValidationResult {
  isValid: boolean;
  error?: string;
  suggestions?: string[];
}

export interface HandleAvailabilityResult {
  available: boolean;
  handle: string;
  suggestions?: string[];
}

/**
 * Handle validation rules
 */
export const HANDLE_RULES = {
  MIN_LENGTH: 3,
  MAX_LENGTH: 20,
  PATTERN: /^[a-z0-9_]+$/,
  RESERVED_WORDS: [
    'admin',
    'root',
    'system',
    'support',
    'help',
    'handle',
    'api',
    'app',
    'official',
    'verified',
    'moderator',
    'mod',
    'staff',
    'team',
    'null',
    'undefined',
    'everyone',
    'channel',
    'settings',
    'profile',
    'login',
    'signup',
    'register',
    'auth',
    'user',
    'account',
  ],
  PROFANITY_LIST: [
    // Add profanity filter words as needed
    'spam',
    'test123',
  ],
};

/**
 * Validate handle format and rules
 */
export function validateHandleFormat(handle: string): HandleValidationResult {
  // Remove @ if present
  const cleanHandle = handle.startsWith('@') ? handle.slice(1) : handle;

  // Check length
  if (cleanHandle.length < HANDLE_RULES.MIN_LENGTH) {
    return {
      isValid: false,
      error: `Handle must be at least ${HANDLE_RULES.MIN_LENGTH} characters long`,
    };
  }

  if (cleanHandle.length > HANDLE_RULES.MAX_LENGTH) {
    return {
      isValid: false,
      error: `Handle must be no more than ${HANDLE_RULES.MAX_LENGTH} characters long`,
    };
  }

  // Check format (lowercase letters, numbers, underscores only)
  if (!HANDLE_RULES.PATTERN.test(cleanHandle)) {
    return {
      isValid: false,
      error: 'Handle can only contain lowercase letters, numbers, and underscores',
    };
  }

  // Check if starts with number
  if (/^\d/.test(cleanHandle)) {
    return {
      isValid: false,
      error: 'Handle cannot start with a number',
    };
  }

  // Check for consecutive underscores
  if (/__/.test(cleanHandle)) {
    return {
      isValid: false,
      error: 'Handle cannot contain consecutive underscores',
    };
  }

  // Check for leading/trailing underscores
  if (cleanHandle.startsWith('_') || cleanHandle.endsWith('_')) {
    return {
      isValid: false,
      error: 'Handle cannot start or end with an underscore',
    };
  }

  // Check reserved words
  if (HANDLE_RULES.RESERVED_WORDS.includes(cleanHandle.toLowerCase())) {
    return {
      isValid: false,
      error: 'This handle is reserved and cannot be used',
    };
  }

  // Check profanity
  if (HANDLE_RULES.PROFANITY_LIST.some((word) => cleanHandle.toLowerCase().includes(word))) {
    return {
      isValid: false,
      error: 'Handle contains inappropriate content',
    };
  }

  return { isValid: true };
}

/**
 * Normalize handle (remove @, lowercase, trim)
 */
export function normalizeHandle(handle: string): string {
  let normalized = handle.trim().toLowerCase();
  if (normalized.startsWith('@')) {
    normalized = normalized.slice(1);
  }
  return normalized;
}

/**
 * Format handle for display (add @ prefix)
 */
export function formatHandle(handle: string): string {
  const normalized = normalizeHandle(handle);
  return `@${normalized}`;
}

/**
 * Generate handle suggestions based on name
 */
export function generateHandleSuggestions(name: string, existingHandles: string[] = []): string[] {
  const baseName = name
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '_')
    .replace(/__+/g, '_')
    .replace(/^_|_$/g, '');

  const suggestions: string[] = [];

  // Base name
  if (baseName.length >= HANDLE_RULES.MIN_LENGTH && !existingHandles.includes(baseName)) {
    suggestions.push(baseName);
  }

  // Add numbers
  for (let i = 1; i <= 5; i++) {
    const numSuggestion = `${baseName}${i}`;
    if (
      numSuggestion.length <= HANDLE_RULES.MAX_LENGTH &&
      !existingHandles.includes(numSuggestion)
    ) {
      suggestions.push(numSuggestion);
    }
  }

  // Add random suffix
  const randomSuffix = Math.floor(Math.random() * 9999)
    .toString()
    .padStart(4, '0');
  const randomSuggestion = `${baseName}${randomSuffix}`;
  if (
    randomSuggestion.length <= HANDLE_RULES.MAX_LENGTH &&
    !existingHandles.includes(randomSuggestion)
  ) {
    suggestions.push(randomSuggestion);
  }

  // Add underscore variants
  const parts = baseName.split('_').filter((p) => p.length > 0);
  if (parts.length > 1) {
    const joined = parts.join('');
    if (
      joined.length >= HANDLE_RULES.MIN_LENGTH &&
      joined.length <= HANDLE_RULES.MAX_LENGTH &&
      !existingHandles.includes(joined)
    ) {
      suggestions.push(joined);
    }
  }

  return suggestions.slice(0, 5); // Return top 5 suggestions
}

/**
 * Check if two handles are similar (for preventing impersonation)
 */
export function areHandlesSimilar(handle1: string, handle2: string): boolean {
  const h1 = normalizeHandle(handle1);
  const h2 = normalizeHandle(handle2);

  if (h1 === h2) return true;

  // Remove underscores and compare
  const h1Clean = h1.replace(/_/g, '');
  const h2Clean = h2.replace(/_/g, '');
  if (h1Clean === h2Clean) return true;

  // Check Levenshtein distance
  const distance = levenshteinDistance(h1, h2);
  return distance <= 2; // Similar if edit distance is 2 or less
}

/**
 * Calculate Levenshtein distance between two strings
 */
function levenshteinDistance(str1: string, str2: string): number {
  const m = str1.length;
  const n = str2.length;
  const dp: number[][] = Array(m + 1)
    .fill(null)
    .map(() => Array(n + 1).fill(0));

  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (str1[i - 1] === str2[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1];
      } else {
        dp[i][j] = Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]) + 1;
      }
    }
  }

  return dp[m][n];
}

/**
 * Validate handle change request (enforce rate limiting rules)
 */
export function canChangeHandle(lastChangeDate: Date | null, minDaysBetweenChanges: number = 30): {
  allowed: boolean;
  reason?: string;
  daysRemaining?: number;
} {
  if (!lastChangeDate) {
    return { allowed: true };
  }

  const daysSinceChange = Math.floor(
    (Date.now() - new Date(lastChangeDate).getTime()) / (1000 * 60 * 60 * 24)
  );

  if (daysSinceChange < minDaysBetweenChanges) {
    return {
      allowed: false,
      reason: `You can only change your handle once every ${minDaysBetweenChanges} days`,
      daysRemaining: minDaysBetweenChanges - daysSinceChange,
    };
  }

  return { allowed: true };
}
