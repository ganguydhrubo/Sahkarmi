import { fireEvent, render, screen } from "@solidjs/testing-library";
import { expect, it, vi } from "vitest";
import type { CustomSkill } from "../../../shared/ipc";
import { SkillsSettings } from "./SkillsSettings";

const skill = (id: string, more: Partial<CustomSkill> = {}): CustomSkill => ({
  ...{ id, name: id, description: "", source: `file: ${id}`, installedAt: "" },
  ...{ sharedPath: `Skills/Custom/${id}/SKILL.md`, ...more },
});

it("adds a skill from a folder and says why a broken one cannot be used (A19 point 3)", async () => {
  const addFromDisk = vi
    .fn()
    .mockResolvedValueOnce({ skills: [skill("quotes")], added: ["quotes"], problem: null })
    .mockResolvedValueOnce({ skills: [skill("quotes")], added: [], problem: "no-skill" });
  Object.defineProperty(window, "sahkarmi", {
    value: {
      customSkills: { list: async () => [skill("old", { problem: "no-file" })], addFromDisk },
      agent: { listBots: async () => [] },
    },
    configurable: true,
    writable: true,
  });
  render(() => <SkillsSettings />);
  await screen.findByText(/missing or cannot be read/);
  await fireEvent.click(screen.getByRole("button", { name: "Add from a folder" }));
  await screen.findByText(/^Added: quotes/);
  expect(addFromDisk).toHaveBeenCalledWith("folder");
  await fireEvent.click(screen.getByRole("button", { name: "Add from a file" }));
  await screen.findByText(/No skill was found there/);
  expect(screen.queryByText(/^Added/)).toBeNull();
});
