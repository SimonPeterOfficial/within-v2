/** PostgreSQL constraint inspection for driver errors and wrapped causes. */
export function isUniqueConstraintViolation(error: unknown, constraint?: string): boolean {
  let current: unknown = error;
  const visited = new Set<unknown>();

  for (let depth = 0; depth < 6 && current && !visited.has(current); depth++) {
    visited.add(current);
    if (typeof current !== "object") return false;

    const candidate = current as {
      code?: unknown;
      constraint?: unknown;
      cause?: unknown;
      originalError?: unknown;
    };
    if (
      candidate.code === "23505" &&
      (!constraint || candidate.constraint === constraint)
    ) {
      return true;
    }
    current = candidate.cause ?? candidate.originalError;
  }

  return false;
}
