import { expect, it } from "vitest";
import type { ApprovalRequest } from "../../shared/ipc";
import { waitingLine } from "./waiting-line";

const ask = (botId: string, title: string, status = "pending") =>
  ({ id: title, botId, title, status }) as ApprovalRequest;
const names: Record<string, string> = { r: "Riya", a: "Amit" };

it("tells in one line who asks and for what, three at most, without ids or paths (B0)", () => {
  const line = waitingLine(
    [
      ask("r", "Send the March invoice"),
      ask("a", "Old one", "approved"),
      ask("a", "Delete C:\\Users\\me\\Shared\\old.csv"),
      ask("x", "Open the page (approval id d4a19b4f-1111-4222-8333-123456789abc)"),
      ask("r", "Fourth"),
      ask("r", "Fifth"),
    ],
    (id) => names[id] ?? "",
  );
  expect(line).toMatch(/^Riya: Send the March invoice\. Amit: Delete old\.csv\. Open the page/);
  expect(line).toMatch(/\+2$/);
  expect(line).not.toMatch(/d4a19b4f|Users|Old one|Fourth/);
  expect(waitingLine([], () => "")).toBe("");
});
