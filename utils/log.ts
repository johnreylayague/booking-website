type DividerLogEntry = Record<string, unknown>;

type DividerLogOptions = {
  /** Char used for the divider line. Defaults to "=". */
  char?: string;
  /** Length of the divider line. Defaults to 40. */
  width?: number;
  /** Title shown in the middle of the top divider. Defaults to "LOG". */
  title?: string;
  /** Console method to use. Defaults to console.log. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  consoleMethod?: (...args: unknown[]) => void;
};

const DEFAULT_CHAR = '=';
const DEFAULT_WIDTH = 40;
const DEFAULT_TITLE = 'LOG';

const buildDivider = (char: string, width: number, title?: string): string => {
  if (!title) return char.repeat(width);
  const sideWidth = Math.max(0, Math.floor((width - title.length - 2) / 2));
  const left = char.repeat(sideWidth);
  const right = char.repeat(width - sideWidth - title.length - 2);
  return `${left} ${title} ${right}`;
};

/**
 * Logs a block of key/value entries wrapped in top and bottom dividers.
 *
 * @example
 *   logBlock({ date: "2026-08-30", user: "johnrey", action: "login" });
 *   // ================ LOG ================
 *   // [date] 2026-08-30
 *   // [user] johnrey
 *   // [action] login
 *   // ====================================
 */
export const logBlock = (
  entries: DividerLogEntry,
  options: DividerLogOptions = {}
): void => {
  const {
    char = DEFAULT_CHAR,
    width = DEFAULT_WIDTH,
    title = DEFAULT_TITLE,
    consoleMethod = console.log,
  } = options;

  const topDivider = buildDivider(char, width, title);
  const bottomDivider = char.repeat(width);

  consoleMethod(topDivider);
  for (const [key, value] of Object.entries(entries)) {
    consoleMethod(`[${key}]`, value);
  }
  consoleMethod(bottomDivider);
};
