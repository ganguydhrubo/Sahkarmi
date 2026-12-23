import type { AgentMemory } from "../../shared/ipc";

/** Text a spreadsheet would run as a formula is kept as text. */
const cell = (value: string) => `"${value.replace(/^(?=[=+\-@\t\r])/, "'").replace(/"/g, '""')}"`;

/** All memories with where they came from and what they said before; opens in any spreadsheet. */
export function memoriesCsv(memories: readonly AgentMemory[]): string {
  const head =
    "name,kind,text,belongs to,valid from,valid until,used by,source,confirmed,changed,state";
  const rows = memories.flatMap((memory) => {
    const more = memory.more ?? {};
    const row = (
      one: {
        content: string;
        validFrom?: string;
        validUntil?: string;
        source?: string;
        at: string;
      },
      state: string,
    ) =>
      [
        memory.key,
        memory.category,
        one.content,
        more.party ?? "",
        one.validFrom ?? "",
        one.validUntil ?? "",
        more.reach ?? "workspace",
        one.source ?? "",
        more.confirmedAt ?? "",
        one.at,
        state,
      ]
        .map(cell)
        .join(",");
    const { validFrom, validUntil, source } = more;
    const now = { content: memory.content, validFrom, validUntil, source, at: memory.updatedAt };
    const unused = more.waiting && !more.confirmedAt;
    return [
      ...(unused ? [] : [row(now, more.off ? "off" : "in use")]),
      ...(more.waiting ? [row(more.waiting, "waiting")] : []),
      ...(more.versions ?? []).map((one) => row(one, "earlier")),
    ];
  });
  return `\ufeff${[head, ...rows].join("\r\n")}\r\n`;
}
