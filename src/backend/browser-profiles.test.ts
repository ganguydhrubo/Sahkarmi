import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { removeOrphanPartitions } from "../main/storage-cleanup";
import { browserPartition } from "./browser-host";
import { BrowserProfileStore, profileFolderName, profilePartition } from "./browser-profiles";

let root = "";
afterEach(async () => {
  if (root) await rm(root, { recursive: true, force: true });
  root = "";
});

async function store() {
  root = await mkdtemp(join(tmpdir(), "sahkarmi-profiles-"));
  const profiles = new BrowserProfileStore(root);
  await profiles.initialize();
  return profiles;
}

describe("browser profiles", () => {
  it("puts coworkers in a shared profile and back in their own browser", async () => {
    const profiles = await store();
    const {
      profiles: [client],
    } = await profiles.save({ name: "  Sharma Traders " });
    expect(client).toMatchObject({ name: "Sharma Traders" });
    expect(client?.id).toMatch(/^[a-z0-9]{8}$/);
    await profiles.assign("bot-a", client?.id ?? null);
    await profiles.assign("bot-b", client?.id ?? null);
    expect(profiles.profileOf("bot-a")).toBe(client?.id);
    await profiles.assign("bot-b", null);
    expect(profiles.profileOf("bot-b")).toBeNull();

    // Kept across a restart.
    const again = new BrowserProfileStore(root);
    await again.initialize();
    expect(again.state().members).toEqual({ "bot-a": client?.id });
  });

  it("sends a deleted profile's coworkers back to their own browsers", async () => {
    const profiles = await store();
    const {
      profiles: [one],
    } = await profiles.save({ name: "Client one" });
    await profiles.assign("bot-a", one?.id ?? null);
    const { state, botIds } = await profiles.remove(one?.id ?? "");
    expect(botIds).toEqual(["bot-a"]);
    expect(state).toEqual({ profiles: [], members: {} });
    await expect(profiles.assign("bot-a", one?.id ?? null)).rejects.toThrow(/no longer exists/);
  });

  it("needs a name and drops members of profiles that are gone", async () => {
    const profiles = await store();
    await expect(profiles.save({ name: " " })).rejects.toThrow(/name/);
    await writeFile(
      join(root, "browser-profiles.json"),
      JSON.stringify({ v: 1, profiles: [], members: { "bot-a": "abcd1234" } }),
    );
    const fresh = new BrowserProfileStore(root);
    await fresh.initialize();
    expect(fresh.profileOf("bot-a")).toBeNull();
  });

  it("never shares a folder name with a coworker's own browser, so cleanup leaves it", async () => {
    expect(profilePartition("abcd1234")).toBe("persist:sahkarmi-profile-abcd1234");
    expect(profilePartition("abcd1234")).not.toBe(browserPartition("abcd1234"));
    root = await mkdtemp(join(tmpdir(), "sahkarmi-profiles-"));
    const folder = join(root, "Partitions", profileFolderName("abcd1234"));
    await rm(folder, { recursive: true, force: true });
    await import("node:fs/promises").then(({ mkdir }) => mkdir(folder, { recursive: true }));
    const result = await removeOrphanPartitions(root, ["bot-live"]);
    expect(result.removed).toEqual([]);
  });
});
