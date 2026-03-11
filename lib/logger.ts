export type Logger = {
  debug: (...args: unknown[]) => void;
  info: (...args: unknown[]) => void;
  warn: (...args: unknown[]) => void;
  error: (...args: unknown[]) => void;
};

function devOnly(fn: (...args: unknown[]) => void) {
  return (...args: unknown[]) => {
    if (__DEV__) fn(...args);
  };
}

/**
 * Simple logger wrapper.
 * - In dev: debug/info/warn/error go to console
 * - In prod: debug/info are suppressed; warn/error remain
 */
export const logger: Logger = {
  debug: devOnly(console.log.bind(console)),
  info: devOnly(console.info.bind(console)),
  warn: console.warn.bind(console),
  error: console.error.bind(console),
};
