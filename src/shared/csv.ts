/** One cell; text a spreadsheet would run as a formula is kept as text. */
export const csvCell = (value: string) =>
  `"${value.replace(/^(?=[=+\-@\t\r])/, "'").replace(/"/g, '""')}"`;

/** A whole file; the mark in front makes Excel read Hindi, Bengali and the rest rightly. */
export const csvFile = (lines: readonly string[]) => `\ufeff${lines.join("\r\n")}\r\n`;
