import type { CrewAvatar } from "../../shared/ipc";
import mailerStill from "./assets/studio/mailer-still.webp";
import outreachStill from "./assets/studio/outreach-still.webp";
import publisherStill from "./assets/studio/publisher-still.webp";
import startupStill from "./assets/studio/startup-still.webp";
import whatsappStill from "./assets/studio/whatsapp-still.webp";

/** Five stable model IDs. Still frames keep all existing image slots lightweight. */
export interface CrewMember {
  id: CrewAvatar;
  name: string;
  /** Status halo colour, the same as on the robot's pedestal. */
  halo: string;
  /** One transparent still per robot; revamp.css layers the head and arm on top for gestures. */
  still: string;
}

export const CREW: readonly CrewMember[] = [
  {
    id: "startup",
    name: "Startup",
    halo: "#2aa8ff",
    still: startupStill,
  },
  {
    id: "publisher",
    name: "Publisher",
    halo: "#ff3fa8",
    still: publisherStill,
  },
  {
    id: "outreach",
    name: "Outreach",
    halo: "#7a3cff",
    still: outreachStill,
  },
  {
    id: "mailer",
    name: "Mailer",
    halo: "#ff8c00",
    still: mailerStill,
  },
  {
    id: "whatsapp",
    name: "WhatsApp",
    halo: "#22e06a",
    still: whatsappStill,
  },
];

export function crewMember(id: CrewAvatar | null | undefined): CrewMember | undefined {
  return id ? CREW.find((member) => member.id === id) : undefined;
}

/**
 * The character shown for a coworker that has no crew robot chosen (an old drawn shape, or no
 * look at all): one of the five, picked from the coworker's id so it never changes between
 * launches. Display only: the saved look stays on disk, so an older version still shows it.
 */
export function stableCrewMember(key: string | undefined): CrewMember {
  let hash = 0;
  for (const char of key ?? "") hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return CREW[hash % CREW.length] as CrewMember;
}
