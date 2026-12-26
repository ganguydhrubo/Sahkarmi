import { expect, it } from "vitest";
import { helpReadyLine } from "./help-line";

it("the ready line follows the language the owner writes in (3q)", () => {
  const line = (text: string) => helpReadyLine([text], true, { language: "de", line: "Fertig" });
  expect(line("Open the portal and send it")).toBe("Login done, continue");
  expect(line("portal ta khule file ta pathiye dao")).toBe("Login hoye geche, continue koro");
  expect(line("yeh file bhejo")).toBe("Login ho gaya, continue karo");
  expect(line("ফাইলটা পাঠাও")).toBe("লগইন হয়ে গেছে, এগিয়ে যাও");
  expect(line("Bitte öffnen")).toBe("Fertig");
  expect(helpReadyLine([], true, { language: "en", line: "x" })).toBe("Login done, continue");
  expect(helpReadyLine(["Open the page"], false, { language: "de", line: "x" })).toBe(
    "This is done, continue",
  );
});
