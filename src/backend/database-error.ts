/**
 * What the log says about a database that did not open. SQLite's own number names the cause that
 * its words ("disk I/O error") leave out: 522 is a short read, 4874 a side file still held.
 */
export function databaseError(error: unknown): string {
  const code = (error as { errcode?: unknown } | null)?.errcode;
  return typeof code === "number" ? `${String(error)} (SQLite ${code})` : String(error);
}
