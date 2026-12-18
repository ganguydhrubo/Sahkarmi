import { render } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { describe, expect, it, vi } from "vitest";
import type { CrewAvatar } from "../../../shared/ipc";
import { CREW, crewMember } from "../crew";
import type { BotProfile } from "../data";
import { AgentAvatar } from "./AgentAvatar";

// Motion is allowed in this file (a separate file covers reduced motion).
vi.hoisted(() => {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }),
  });
});

type AvatarBot = Pick<BotProfile, "avatarShape" | "avatarColor" | "accent" | "avatarModel">;

function bot(extra: Partial<AvatarBot> = {}): AvatarBot {
  return { avatarShape: "hex", avatarColor: "green", accent: "teal", ...extra };
}

function outer(container: HTMLElement): HTMLElement {
  const el = container.firstElementChild as HTMLElement | null;
  if (!el) throw new Error("nothing rendered");
  return el;
}

describe("AgentAvatar: only the five new characters (owner, 18 Dec)", () => {
  it("shows a character, not a drawn shape, when no robot is chosen", () => {
    const { container } = render(() => (
      <AgentAvatar bot={{ ...bot({ avatarModel: null }), id: "maya-1" }} />
    ));
    const el = outer(container);
    expect(el).toHaveClass("crew-avatar");
    expect(el.querySelector(".agent-mark")).toBeNull();
  });

  it("picks the same character for the same coworker every time, and keeps the saved value", () => {
    const saved = { ...bot({ avatarModel: null, avatarShape: "hex" }), id: "emma-7" };
    const first = render(() => <AgentAvatar bot={saved} />);
    const crew = outer(first.container).dataset.crew;
    first.unmount();
    const again = render(() => <AgentAvatar bot={saved} />);
    expect(outer(again.container).dataset.crew).toBe(crew);
    expect(saved.avatarShape).toBe("hex");
    expect(saved.avatarModel).toBeNull();
  });

  it("shows a character when the robot id is unknown or model is null", () => {
    const unknown = render(() => (
      <AgentAvatar bot={{ ...bot({ avatarModel: "nobody" as unknown as CrewAvatar }), id: "x" }} />
    ));
    expect(outer(unknown.container)).toHaveClass("crew-avatar");
    const forced = render(() => <AgentAvatar bot={bot({ avatarModel: "startup" })} model={null} />);
    expect(outer(forced.container)).toHaveClass("crew-avatar");
  });
});

describe("AgentAvatar: crew robot", () => {
  it("marks the open chat's robot live: one still, the pose layer and data-live", () => {
    const member = crewMember("publisher");
    if (!member) throw new Error("publisher robot missing");
    const { container } = render(() => (
      <AgentAvatar bot={bot({ avatarModel: "publisher" })} live />
    ));
    const el = outer(container);
    expect(el).toHaveClass("bot-avatar", "crew-avatar");
    expect(el).toHaveAttribute("data-crew", "publisher");
    expect(el).toHaveAttribute("data-live", "");
    expect(el).toHaveAttribute("aria-hidden", "true");
    expect(el.style.getPropertyValue("--crew-halo")).toBe(member.halo);
    expect(el.querySelector("svg")).toBeNull();

    // No looping images: the gestures are CSS on the pose layer, one shot each.
    const imgs = Array.from(el.querySelectorAll("img"));
    expect(imgs).toHaveLength(1);
    expect(imgs[0]).toHaveClass("crew-avatar-still");
    expect(imgs[0]).toHaveAttribute("src", member.still);
    expect(imgs[0]).toHaveAttribute("alt", "");
    expect(imgs[0].getAttribute("draggable")).toBe("false");
    expect(el.querySelector(".crew-pose")).not.toBeNull();
    expect(el.querySelector(".crew-avatar-idle")).toBeNull();
    expect(el.querySelector(".crew-avatar-wave")).toBeNull();
  });

  it("shows the same still without data-live in lists, so nothing moves at idle", () => {
    const member = crewMember("publisher");
    if (!member) throw new Error("publisher robot missing");
    const { container } = render(() => <AgentAvatar bot={bot({ avatarModel: "publisher" })} />);
    const el = outer(container);
    expect(el.hasAttribute("data-live")).toBe(false);
    const imgs = Array.from(el.querySelectorAll("img"));
    expect(imgs).toHaveLength(1);
    expect(imgs[0]).toHaveClass("crew-avatar-still");
    expect(imgs[0]).toHaveAttribute("src", member.still);
    expect(imgs[0].getAttribute("src")).toMatch(/-still.webp$/);
  });

  it("does not add the accent, shape or colour classes", () => {
    const { container } = render(() => <AgentAvatar bot={bot({ avatarModel: "mailer" })} />);
    const el = outer(container);
    expect(el).toHaveClass("crew-avatar");
    for (const name of el.classList) {
      expect(name).not.toMatch(/^bot-avatar-/);
    }
  });

  it("uses the model prop over the bot's robot", () => {
    const { container } = render(() => (
      <AgentAvatar bot={bot({ avatarModel: "mailer" })} model="whatsapp" />
    ));
    expect(outer(container)).toHaveAttribute("data-crew", "whatsapp");
  });

  it("shows a robot from the model prop alone", () => {
    for (const member of CREW) {
      const { container, unmount } = render(() => <AgentAvatar model={member.id} />);
      const el = outer(container);
      expect(el).toHaveAttribute("data-crew", member.id);
      expect(el.style.getPropertyValue("--crew-halo")).toBe(member.halo);
      expect(el.querySelector(".crew-avatar-still")).toHaveAttribute("src", member.still);
      unmount();
    }
  });

  it("keeps the caller's class and style next to the halo", () => {
    const { container } = render(() => (
      <AgentAvatar model="outreach" class="exchange-agent-avatar" style={{ width: "20px" }} />
    ));
    const el = outer(container);
    expect(el).toHaveClass("bot-avatar", "crew-avatar", "exchange-agent-avatar");
    expect(el.style.width).toBe("20px");
    expect(el.style.getPropertyValue("--crew-halo")).toBe(crewMember("outreach")?.halo);
  });

  it("follows the model when it changes; no robot shows a stable character", () => {
    const [model, setModel] = createSignal<CrewAvatar | null>("startup");
    const { container } = render(() => (
      <AgentAvatar bot={bot({ avatarModel: "mailer" })} model={model()} />
    ));
    expect(outer(container)).toHaveAttribute("data-crew", "startup");
    setModel(null);
    expect(outer(container)).toHaveClass("crew-avatar");
    expect(outer(container).querySelector(".agent-mark")).toBeNull();
    setModel("outreach");
    expect(outer(container)).toHaveAttribute("data-crew", "outreach");
  });
});
