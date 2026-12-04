import { randomUUID } from "node:crypto";
import { join } from "node:path";
import type { BrowserProfile, BrowserProfileState, SaveBrowserProfile } from "../shared/ipc";
import { JsonFile } from "./json-file";
import { isRecord } from "./protocol";

/**
 * Browser profiles: named sets of website sign-ins, one per client or business. Every coworker
 * still has a browser of its own by default; a coworker put in a profile uses that profile's
 * sign-ins instead, shared with the other coworkers in it. Sign in once (in any of their
 * browsers) and all of them are signed in, while other clients' logins never mix in.
 *
 * Only names, colours and who is in which profile are kept here. The sign-ins themselves stay
 * in Chromium's own encrypted store, under Partitions/sahkarmi-profile-<id>.
 */

const FILE = "browser-profiles.json";
export const MAX_BROWSER_PROFILES = 12;
export const BROWSER_PROFILE_COLOURS = [
  "#2563EB",
  "#16A34A",
  "#DC2626",
  "#D97706",
  "#7C3AED",
  "#DB2777",
  "#0891B2",
  "#475569",
] as const;

interface ProfileFile {
  v: 1;
  profiles: BrowserProfile[];
  /** botId → profile id. A coworker missing here uses its own browser. */
  members: Record<string, string>;
}

/** The Chromium partition of a profile. Never "sahkarmi-browser-…": those are coworkers' own. */
export function profilePartition(profileId: string): string {
  return `persist:sahkarmi-profile-${profileId}`;
}

/** The folder under <userData>/Partitions that partition lives in. */
export function profileFolderName(profileId: string): string {
  return `sahkarmi-profile-${profileId}`;
}

const PROFILE_ID = /^[a-z0-9]{8}$/;

export class BrowserProfileStore {
  readonly #file: JsonFile<ProfileFile>;
  #profiles: BrowserProfile[] = [];
  #members = new Map<string, string>();

  constructor(userDataPath: string) {
    this.#file = new JsonFile(join(userDataPath, FILE), { recoverCorrupt: true });
  }

  async initialize(): Promise<void> {
    const saved = await this.#file.read(() => ({ v: 1, profiles: [], members: {} }), isProfileFile);
    this.#profiles = saved.profiles.filter(isProfile);
    const known = new Set(this.#profiles.map((profile) => profile.id));
    this.#members = new Map(
      Object.entries(saved.members).filter(
        (entry): entry is [string, string] => typeof entry[1] === "string" && known.has(entry[1]),
      ),
    );
  }

  state(): BrowserProfileState {
    return {
      profiles: this.#profiles.map((profile) => ({ ...profile })),
      members: Object.fromEntries(this.#members),
    };
  }

  /** The profile a coworker's browser uses, or null for its own browser. */
  profileOf(botId: string): string | null {
    return this.#members.get(botId) ?? null;
  }

  async save(input: SaveBrowserProfile): Promise<BrowserProfileState> {
    const name = (input.name ?? "").trim().slice(0, 40);
    if (!name) throw new Error("Give the profile a name, for example the client's name.");
    const colour = BROWSER_PROFILE_COLOURS.includes(
      input.colour as (typeof BROWSER_PROFILE_COLOURS)[number],
    )
      ? (input.colour as string)
      : BROWSER_PROFILE_COLOURS[this.#profiles.length % BROWSER_PROFILE_COLOURS.length];
    const existing = input.id ? this.#profiles.find((profile) => profile.id === input.id) : null;
    if (existing) {
      existing.name = name;
      existing.colour = colour;
    } else {
      if (this.#profiles.length >= MAX_BROWSER_PROFILES) {
        throw new Error(`Up to ${MAX_BROWSER_PROFILES} browser profiles can be made.`);
      }
      this.#profiles.push({
        id: randomUUID().replace(/-/g, "").slice(0, 8),
        name,
        colour,
        createdAt: new Date().toISOString(),
      });
    }
    await this.#save();
    return this.state();
  }

  /** Removes the profile; its coworkers go back to their own browsers. Returns who they were. */
  async remove(id: string): Promise<{ state: BrowserProfileState; botIds: string[] }> {
    const botIds = [...this.#members].filter(([, profile]) => profile === id).map(([bot]) => bot);
    const before = this.#profiles.length;
    this.#profiles = this.#profiles.filter((profile) => profile.id !== id);
    for (const botId of botIds) this.#members.delete(botId);
    if (this.#profiles.length !== before || botIds.length) await this.#save();
    return { state: this.state(), botIds };
  }

  /** Puts a coworker in a profile, or back in its own browser (null). */
  async assign(botId: string, profileId: string | null): Promise<BrowserProfileState> {
    if (profileId && !this.#profiles.some((profile) => profile.id === profileId)) {
      throw new Error("That profile no longer exists.");
    }
    if ((this.#members.get(botId) ?? null) === profileId) return this.state();
    if (profileId) this.#members.set(botId, profileId);
    else this.#members.delete(botId);
    await this.#save();
    return this.state();
  }

  /** A deleted coworker leaves its profile (the profile and its sign-ins stay). */
  async forgetBot(botId: string): Promise<void> {
    if (this.#members.delete(botId)) await this.#save();
  }

  async #save(): Promise<void> {
    await this.#file.write({
      v: 1,
      profiles: this.#profiles,
      members: Object.fromEntries(this.#members),
    });
  }
}

function isProfile(value: unknown): value is BrowserProfile {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    PROFILE_ID.test(value.id) &&
    typeof value.name === "string" &&
    typeof value.colour === "string" &&
    typeof value.createdAt === "string"
  );
}

function isProfileFile(value: unknown): value is ProfileFile {
  return (
    isRecord(value) && value.v === 1 && Array.isArray(value.profiles) && isRecord(value.members)
  );
}
