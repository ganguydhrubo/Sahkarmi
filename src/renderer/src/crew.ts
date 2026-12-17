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
  /** All slots share one still. CSS moves the head and arm on interaction. */
  idle: string;
  wave: string;
  still: string;
}

export const CREW: readonly CrewMember[] = [
  {
    id: "startup",
    name: "Startup",
    halo: "#2aa8ff",
    idle: startupStill,
    wave: startupStill,
    still: startupStill,
  },
  {
    id: "publisher",
    name: "Publisher",
    halo: "#ff3fa8",
    idle: publisherStill,
    wave: publisherStill,
    still: publisherStill,
  },
  {
    id: "outreach",
    name: "Outreach",
    halo: "#7a3cff",
    idle: outreachStill,
    wave: outreachStill,
    still: outreachStill,
  },
  {
    id: "mailer",
    name: "Mailer",
    halo: "#ff8c00",
    idle: mailerStill,
    wave: mailerStill,
    still: mailerStill,
  },
  {
    id: "whatsapp",
    name: "WhatsApp",
    halo: "#22e06a",
    idle: whatsappStill,
    wave: whatsappStill,
    still: whatsappStill,
  },
];

export function crewMember(id: CrewAvatar | null | undefined): CrewMember | undefined {
  return id ? CREW.find((member) => member.id === id) : undefined;
}
