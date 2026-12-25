/** Where the light and the card go. Pure sums, so they can be tested without a screen. */
export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}
export type Side = "right" | "left" | "below" | "above" | "over";

export const AIR = 6;
const GAP = 18;
const MARGIN = 12;
const POINTER = 14;

/** The lit hole: the part with 6 px of air, never past the window's edge. */
export function holeFor(part: Box, view: { width: number; height: number }): Box {
  const left = Math.max(3, part.left - AIR);
  const top = Math.max(3, part.top - AIR);
  return {
    left,
    top,
    width: Math.max(0, Math.min(view.width - 3, part.left + part.width + AIR) - left),
    height: Math.max(0, Math.min(view.height - 3, part.top + part.height + AIR) - top),
  };
}

export interface Seat {
  left: number;
  top: number;
  side: Side;
  /** The most height the card may take there. */
  room: number;
  /** Where on the card's edge the pointer stands, to aim at the middle of the lit part. */
  pointX: number;
  pointY: number;
}

/** A tall part that leaves no room for the card is lit at its top only, so nothing covers it. */
export function trimFor(
  hole: Box,
  card: { width: number; height: number },
  view: { width: number; height: number },
): Box {
  const fits =
    view.width - hole.left - hole.width >= card.width + GAP + MARGIN ||
    hole.left >= card.width + GAP + MARGIN ||
    view.height - hole.top - hole.height >= card.height + GAP + MARGIN ||
    hole.top >= card.height + GAP + MARGIN;
  const height = Math.max(96, view.height - MARGIN - GAP - card.height - hole.top);
  if (fits || height >= hole.height || view.height - hole.top - height - GAP - MARGIN < 170)
    return hole;
  return { ...hole, height };
}

/** Beside the hole where there is room, on the reading side first; never over it if it can be. */
export function placeCard(
  hole: Box,
  card: { width: number; height: number },
  view: { width: number; height: number },
  rtl = false,
): Seat {
  const room: Record<Exclude<Side, "over">, number> = {
    right: view.width - (hole.left + hole.width) - GAP - MARGIN,
    left: hole.left - GAP - MARGIN,
    below: view.height - (hole.top + hole.height) - GAP - MARGIN,
    above: hole.top - GAP - MARGIN,
  };
  const order: Array<Exclude<Side, "over">> =
    // A wide part has its card under or over it, where the eye goes on.
    hole.width > view.width / 2
      ? ["below", "above", "right", "left"]
      : rtl
        ? ["left", "right", "below", "above"]
        : ["right", "left", "below", "above"];
  const across = (side: Side) => side === "right" || side === "left";
  const need = (side: Side) => (across(side) ? card.width : card.height);
  const full = view.height - 2 * MARGIN;
  let side: Side | undefined = order.find((one) => room[one] >= need(one));
  // No side holds the whole card: the roomier of below and above, and the card scrolls inside.
  if (!side) side = room.below >= room.above ? "below" : "above";
  if (!across(side) && room[side as "below" | "above"] < 170) side = "over";
  const height = Math.min(
    card.height,
    across(side) || side === "over" ? full : room[side as "below" | "above"],
  );
  const keep = (at: number, size: number, whole: number) =>
    Math.max(MARGIN, Math.min(at, whole - size - MARGIN));
  const midX = keep(hole.left + hole.width / 2 - card.width / 2, card.width, view.width);
  const midY = keep(hole.top + hole.height / 2 - height / 2, height, view.height);
  const seat = (left: number, top: number, most: number): Seat => {
    const aim = (middle: number, size: number) =>
      Math.max(18, Math.min(middle - POINTER / 2, size - 18 - POINTER));
    return {
      left,
      top,
      side,
      room: most,
      pointX: aim(hole.left + hole.width / 2 - left, card.width),
      pointY: aim(hole.top + hole.height / 2 - top, height),
    };
  };
  switch (side) {
    case "right":
      return seat(hole.left + hole.width + GAP, midY, full);
    case "left":
      return seat(hole.left - GAP - card.width, midY, full);
    case "below":
      return seat(midX, hole.top + hole.height + GAP, room.below);
    case "above":
      return seat(midX, hole.top - GAP - height, room.above);
    default: {
      // Nowhere beside it: the corner farthest from the middle of the part.
      const middleX = hole.left + hole.width / 2;
      const middleY = hole.top + hole.height / 2;
      return seat(
        middleX < view.width / 2 ? view.width - card.width - MARGIN : MARGIN,
        middleY < view.height / 2 ? view.height - height - MARGIN : MARGIN,
        full,
      );
    }
  }
}

/** A rounded box as one path. */
export function roundedPath(box: Box, radius: number): string {
  const { left: x, top: y, width: w, height: h } = box;
  const r = Math.max(0, Math.min(radius, w / 2, h / 2));
  const n = (value: number) => Math.round(value * 10) / 10;
  return (
    `M${n(x + r)} ${n(y)}H${n(x + w - r)}A${n(r)} ${n(r)} 0 0 1 ${n(x + w)} ${n(y + r)}` +
    `V${n(y + h - r)}A${n(r)} ${n(r)} 0 0 1 ${n(x + w - r)} ${n(y + h)}` +
    `H${n(x + r)}A${n(r)} ${n(r)} 0 0 1 ${n(x)} ${n(y + h - r)}` +
    `V${n(y + r)}A${n(r)} ${n(r)} 0 0 1 ${n(x + r)} ${n(y)}Z`
  );
}

/** Long answers show their first sentences on the card; the rest waits under "More". */
export function splitText(text: string, most = 150): [lead: string, rest: string] {
  if (text.length <= most) return [text, ""];
  let end = 0;
  for (const stop of text.matchAll(/[.!?](?=\s)|[।؟](?=\s)|[。！？]/gu)) {
    const at = (stop.index ?? 0) + stop[0].length;
    // "1. " starts a list line and ends no sentence.
    if (/(^|\s)\d$/.test(text.slice(0, stop.index))) continue;
    if (at > most && end > 0) break;
    end = at;
    if (at > most) break;
  }
  if (end === 0 || end >= text.length) return [text, ""];
  return [text.slice(0, end).trim(), text.slice(end).trim()];
}
