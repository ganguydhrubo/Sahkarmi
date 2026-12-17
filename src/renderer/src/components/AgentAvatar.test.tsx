import { render } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { describe, expect, it, vi } from "vitest";
import type { BotAvatarColor, CrewAvatar } from "../../../shared/ipc";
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

describe("AgentAvatar: drawn mark", () => {
  it("uses blob, orange and neutral when given nothing", () => {
    const { container } = render(() => <AgentAvatar />);
    const el = outer(container);
    expect(container.children).toHaveLength(1);
    expect(el.tagName).toBe("SPAN");
    expect(el).toHaveClass(
      "bot-avatar",
      "bot-avatar-neutral",
      "bot-avatar-shape-blob",
      "bot-avatar-color-orange",
    );
    expect(el).not.toHaveClass("crew-avatar");
    expect(el).toHaveAttribute("aria-hidden", "true");
    expect(el.hasAttribute("data-crew")).toBe(false);
  });

  it("holds exactly one AgentMark svg", () => {
    const { container } = render(() => <AgentAvatar bot={bot()} />);
    const el = outer(container);
    expect(el.children).toHaveLength(1);
    const svg = el.firstElementChild;
    expect(svg?.tagName.toLowerCase()).toBe("svg");
    expect(svg).toHaveClass("agent-mark", "agent-mark-3d");
    expect(el.querySelector("img")).toBeNull();
  });

  it("takes shape, colour and accent from the bot", () => {
    const { container } = render(() => (
      <AgentAvatar bot={bot({ avatarShape: "cloud", avatarColor: "violet", accent: "purple" })} />
    ));
    expect(outer(container)).toHaveClass(
      "bot-avatar",
      "bot-avatar-purple",
      "bot-avatar-shape-cloud",
      "bot-avatar-color-violet",
    );
  });

  it("lets shape and colour props override the bot", () => {
    const { container } = render(() => (
      <AgentAvatar bot={bot({ accent: "coral" })} shape="teardrop" color="magenta" />
    ));
    const el = outer(container);
    expect(el).toHaveClass(
      "bot-avatar-coral",
      "bot-avatar-shape-teardrop",
      "bot-avatar-color-magenta",
    );
    expect(el).not.toHaveClass("bot-avatar-shape-hex");
    expect(el).not.toHaveClass("bot-avatar-color-green");
  });

  it("works with shape and colour but no bot", () => {
    const { container } = render(() => <AgentAvatar bot={undefined} shape="wedge" color="red" />);
    expect(outer(container)).toHaveClass(
      "bot-avatar-neutral",
      "bot-avatar-shape-wedge",
      "bot-avatar-color-red",
    );
  });

  it("adds the caller's class and style", () => {
    const { container } = render(() => (
      <AgentAvatar
        bot={bot()}
        class="marketplace-avatar"
        style={{ width: "44px", height: "44px", "margin-bottom": "15px" }}
      />
    ));
    const el = outer(container);
    expect(el).toHaveClass("bot-avatar", "marketplace-avatar", "bot-avatar-shape-hex");
    expect(el.style.width).toBe("44px");
    expect(el.style.height).toBe("44px");
    expect(el.style.marginBottom).toBe("15px");
  });

  it("follows prop changes", () => {
    const [color, setColor] = createSignal<BotAvatarColor>("blue");
    const { container } = render(() => <AgentAvatar shape="pebble" color={color()} />);
    const el = outer(container);
    expect(el).toHaveClass("bot-avatar-color-blue");
    setColor("yellow");
    expect(outer(container)).toHaveClass("bot-avatar-color-yellow");
    expect(outer(container)).not.toHaveClass("bot-avatar-color-blue");
  });

  it("draws the mark when model is null even if the bot has a robot", () => {
    const { container } = render(() => (
      <AgentAvatar bot={bot({ avatarModel: "startup" })} model={null} shape="squircle" />
    ));
    const el = outer(container);
    expect(el).not.toHaveClass("crew-avatar");
    expect(el).toHaveClass("bot-avatar-shape-squircle", "bot-avatar-color-green");
    expect(el.querySelector("svg")).not.toBeNull();
    expect(el.querySelector("img")).toBeNull();
  });

  it("draws the mark when the bot's robot is null", () => {
    const { container } = render(() => <AgentAvatar bot={bot({ avatarModel: null })} />);
    expect(outer(container)).not.toHaveClass("crew-avatar");
    expect(outer(container).querySelector("svg")).not.toBeNull();
  });

  it("draws the mark when the robot id is unknown", () => {
    const { container } = render(() => (
      <AgentAvatar bot={bot({ avatarModel: "nobody" as unknown as CrewAvatar })} />
    ));
    expect(outer(container)).not.toHaveClass("crew-avatar");
    expect(outer(container).querySelector("svg")).not.toBeNull();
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
    const { container } = render(() => (
      <AgentAvatar bot={bot({ avatarModel: "mailer" })} shape="hex" color="green" />
    ));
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

  it("switches between robot and mark when the model changes", () => {
    const [model, setModel] = createSignal<CrewAvatar | null>("startup");
    const { container } = render(() => (
      <AgentAvatar bot={bot({ avatarModel: "mailer" })} model={model()} />
    ));
    expect(outer(container)).toHaveAttribute("data-crew", "startup");
    setModel(null);
    expect(outer(container)).not.toHaveClass("crew-avatar");
    expect(outer(container)).toHaveClass("bot-avatar-shape-hex");
    setModel("outreach");
    expect(outer(container)).toHaveAttribute("data-crew", "outreach");
  });
});
