/**
 * The pixel office on one canvas. It only shows what it is told (who works, who waits, who is
 * idle) and never touches a coworker.
 *
 * Cost rules: the still room is drawn once to a hidden canvas; a frame is drawn only when
 * something changed; requestAnimationFrame runs only while somebody walks; one slow timer
 * (2 ticks a second) moves the "z z", the screens and the bell; when the office is not active
 * (other screen, hidden or minimised window) nothing runs at all.
 */
import {
  counterSlot,
  findPath,
  layoutOffice,
  type OfficeLayout,
  type Point,
  TILE,
  type Tile,
  tileAnchor,
} from "./layout";
import {
  type Activity,
  type AppStatus,
  activityOf,
  advance,
  type CharState,
  type Machine,
  type Place,
  START,
} from "./machine";
import {
  type DayPhase,
  dayPhase,
  drawAlert,
  drawChair,
  drawDesk,
  drawDone,
  drawHands,
  drawHighlight,
  drawRoom,
  drawScreen,
  drawScreenGlow,
  drawShadow,
  drawSleep,
  drawTalk,
  drawWaitBell,
} from "./room";
import {
  CYCLES,
  drawCharacterSheet,
  FRAME,
  FRAME_COUNT,
  HEAD_HEIGHT,
  type Look,
  lookFor,
  paletteFor,
  SPRITE_H,
  SPRITE_W,
} from "./sprites";

export interface CrewMember {
  id: string;
  status: AppStatus;
}

export interface OfficeOptions {
  reducedMotion: boolean;
  dark: boolean;
  desksPerRow?: number;
  /** Called once when drawing fails; the engine has already stopped everything. */
  onError?: (error: unknown) => void;
  now?: () => Date;
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface OfficeEngine {
  setCrew(crew: CrewMember[]): void;
  /** Today's finished tasks, for the whiteboard. */
  setFinished(count: number): void;
  setDark(dark: boolean): void;
  setReducedMotion(reduced: boolean): void;
  setDesksPerRow(desksPerRow: number | undefined): void;
  /** One coworker sent a message to another: the sender walks over and talks. */
  say(fromId: string, toId: string): void;
  /** A coworker finished a task: a short stretch and a "done" sign. */
  cheer(id: string): void;
  setHighlight(id: string | null): void;
  /** false = stop everything (hidden, minimised, other screen); true = run again. */
  setActive(active: boolean): void;
  /** Which coworker is at this room pixel, if any. */
  hit(x: number, y: number): string | null;
  boxOf(id: string): Box | null;
  stateOf(id: string): { state: CharState; place: Place; activity: Activity } | null;
  layout(): OfficeLayout;
  /** What is scheduled right now. All false = the office costs nothing. */
  running(): { timer: boolean; frame: boolean; timeout: boolean };
  dispose(): void;
}

export const TICK_MS = 500;
/** Pixels a character walks in one second. */
export const WALK_SPEED = 46;
const TALK_TICKS = 6;
const CHEER_TICKS = 6;
const SIGN_MS = TALK_TICKS * TICK_MS;

type Facing = "down" | "up" | "left" | "right";

interface Actor {
  id: string;
  look: Look;
  sheet: HTMLCanvasElement | null;
  status: AppStatus;
  machine: Machine;
  desk: number;
  x: number;
  y: number;
  facing: Facing;
  path: Point[];
  /** The last tile the feet were on; null while seated at the own desk. */
  tile: Tile | null;
  slot: number;
  visits: string[];
  talkTicks: number;
  cheerTicks: number;
  walked: number;
}

function context(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("The office needs a 2D canvas.");
  ctx.imageSmoothingEnabled = false;
  return ctx;
}

export function createOffice(canvas: HTMLCanvasElement, options: OfficeOptions): OfficeEngine {
  const now = options.now ?? (() => new Date());
  const ctx = context(canvas);
  const background = canvas.ownerDocument.createElement("canvas");
  let backgroundCtx: CanvasRenderingContext2D | null = null;
  const deskSprites = new Map<number, HTMLCanvasElement>();
  let chairSprite: HTMLCanvasElement | undefined;

  let dark = options.dark;
  let reducedMotion = options.reducedMotion;
  let desksPerRow = options.desksPerRow;
  let room = layoutOffice(0, desksPerRow);
  let actors: Actor[] = [];
  const byId = new Map<string, Actor>();
  let finished = 0;
  /** Set while the whiteboard's tick is highlighted after the count went up. */
  let tickTimer: ReturnType<typeof setTimeout> | undefined;
  let phase: DayPhase = dayPhase(now().getHours());
  let minute = now().getMinutes();
  let highlight: string | null = null;

  let active = false;
  let disposed = false;
  let failed = false;
  let tick = 0;
  let dirty = true;
  let backgroundStale = true;
  let frameId: number | null = null;
  let timerId: ReturnType<typeof setInterval> | null = null;
  let signTimeout: ReturnType<typeof setTimeout> | null = null;
  let lastFrameAt = 0;

  function sizeCanvas(): void {
    if (canvas.width !== room.width) canvas.width = room.width;
    if (canvas.height !== room.height) canvas.height = room.height;
    ctx.imageSmoothingEnabled = false;
    backgroundStale = true;
    dirty = true;
  }

  sizeCanvas();

  // -------------------------------------------------------------------------------------------
  // Who is where
  // -------------------------------------------------------------------------------------------

  function seatOf(actor: Actor): Point {
    return room.desks[actor.desk]?.seat ?? { x: 24, y: 96 };
  }

  function doorOf(actor: Actor): Tile {
    return room.desks[actor.desk]?.door ?? { tx: 0, ty: 6 };
  }

  function freeSlot(): number {
    const taken = new Set(actors.filter((actor) => actor.slot >= 0).map((actor) => actor.slot));
    let slot = 0;
    while (taken.has(slot)) slot++;
    return slot;
  }

  function destination(actor: Actor, machine: Machine): { tile: Tile; end: Point | null } {
    if (machine.place === "counter") {
      if (actor.slot < 0) actor.slot = freeSlot();
      return { tile: counterSlot(room, actor.slot), end: null };
    }
    actor.slot = -1;
    if (machine.place === "visit") {
      const host = machine.target ? byId.get(machine.target) : undefined;
      return { tile: host ? doorOf(host) : doorOf(actor), end: null };
    }
    return { tile: doorOf(actor), end: seatOf(actor) };
  }

  function plan(actor: Actor, machine: Machine): void {
    const from = actor.tile ?? doorOf(actor);
    const { tile, end } = destination(actor, machine);
    const tiles = findPath(room, from, tile) ?? [from, tile];
    actor.path = tiles.map(tileAnchor);
    if (end) actor.path.push(end);
  }

  /** Puts a character straight where its state wants it (first show, resume, new layout). */
  function settle(actor: Actor): void {
    actor.path = [];
    actor.walked = 0;
    if (actor.machine.state === "walk") actor.machine = advance(actor.machine, { type: "arrive" });
    const { tile, end } = destination(actor, actor.machine);
    if (end) {
      actor.x = end.x;
      actor.y = end.y;
      actor.tile = null;
      actor.facing = "down";
    } else {
      const at = tileAnchor(tile);
      actor.x = at.x;
      actor.y = at.y;
      actor.tile = tile;
      actor.facing = actor.machine.place === "visit" ? "left" : "down";
      if (actor.machine.place === "visit" && actor.talkTicks <= 0) actor.talkTicks = TALK_TICKS;
    }
  }

  function visiting(actor: Actor): boolean {
    while (actor.visits.length > 0 && !byId.has(actor.visits[0])) actor.visits.shift();
    return actor.visits.length > 0;
  }

  /** Re-reads what the app says about a coworker and moves the character's machine. */
  function refresh(actor: Actor): void {
    const activity = activityOf({ status: actor.status, visiting: visiting(actor) });
    const before = actor.machine;
    const next = advance(before, {
      type: "want",
      activity,
      target: actor.visits[0] ?? null,
      reducedMotion,
    });
    actor.machine = next;
    if (next.place !== "counter") actor.slot = -1;
    const newTrip =
      next.state === "walk" &&
      (before.state !== "walk" || before.place !== next.place || before.target !== next.target);
    if (newTrip) {
      if (active) plan(actor, next);
      else settle(actor);
    }
    dirty = true;
  }

  function arrive(actor: Actor): void {
    actor.machine = advance(actor.machine, { type: "arrive" });
    actor.walked = 0;
    if (actor.machine.place === "desk") {
      actor.tile = null;
      actor.facing = "down";
    } else if (actor.machine.place === "visit") {
      actor.facing = "left";
      actor.talkTicks = TALK_TICKS;
    } else {
      actor.facing = "down";
    }
  }

  function walk(actor: Actor, seconds: number): void {
    let left = WALK_SPEED * seconds;
    while (left > 0 && actor.path.length > 0) {
      const goal = actor.path[0];
      const dx = goal.x - actor.x;
      const dy = goal.y - actor.y;
      const distance = Math.hypot(dx, dy);
      if (Math.abs(dx) > Math.abs(dy)) actor.facing = dx > 0 ? "right" : "left";
      else if (dy !== 0) actor.facing = dy > 0 ? "down" : "up";
      if (distance <= left) {
        actor.x = goal.x;
        actor.y = goal.y;
        actor.tile = { tx: Math.floor(goal.x / TILE), ty: Math.floor(goal.y / TILE) };
        actor.path.shift();
        actor.walked += distance;
        left -= distance;
      } else {
        actor.x += (dx / distance) * left;
        actor.y += (dy / distance) * left;
        actor.walked += left;
        left = 0;
      }
    }
    if (actor.path.length === 0) arrive(actor);
  }

  const walking = () => actors.some((actor) => actor.machine.state === "walk");

  // -------------------------------------------------------------------------------------------
  // Drawing
  // -------------------------------------------------------------------------------------------

  /** Time one picture of the room may spend on people drawn for the first time (A7), in ms. */
  const NEW_PEOPLE_MS = 8;
  let newPeopleUntil = 0;
  let peopleMissing = false;

  /** A person's pictures; null when this frame has no time left: the next one draws them. */
  function sheetOf(actor: Actor): HTMLCanvasElement | null {
    if (!actor.sheet) {
      if (performance.now() > newPeopleUntil) {
        peopleMissing = true;
        return null;
      }
      const sheet = canvas.ownerDocument.createElement("canvas");
      sheet.width = SPRITE_W * FRAME_COUNT;
      sheet.height = SPRITE_H;
      drawCharacterSheet(context(sheet), actor.look);
      actor.sheet = sheet;
    }
    return actor.sheet;
  }

  function deskSprite(item: number): HTMLCanvasElement {
    let sprite = deskSprites.get(item);
    if (!sprite) {
      sprite = canvas.ownerDocument.createElement("canvas");
      sprite.width = 36;
      sprite.height = 38;
      // Room for the monitor's top edge and the flag: the desk is drawn 2 pixels in.
      drawDesk(context(sprite), 2, 2, item);
      deskSprites.set(item, sprite);
    }
    return sprite;
  }

  /** The chair as one picture: pixel by pixel it cost 140 small squares per desk and frame. */
  function chair(): HTMLCanvasElement {
    if (!chairSprite) {
      chairSprite = canvas.ownerDocument.createElement("canvas");
      chairSprite.width = 20;
      chairSprite.height = 11;
      drawChair(context(chairSprite), 0, 3);
    }
    return chairSprite;
  }

  function drawBackground(): void {
    if (background.width !== room.width) background.width = room.width;
    if (background.height !== room.height) background.height = room.height;
    backgroundCtx = context(background);
    const time = now();
    drawRoom(backgroundCtx, room, {
      phase,
      dark,
      finished,
      tick: tickTimer !== undefined,
      hour: time.getHours(),
      minute: time.getMinutes(),
    });
    backgroundStale = false;
  }

  function frameOf(sheet: HTMLCanvasElement, frame: number, x: number, y: number): void {
    ctx.drawImage(sheet, frame * SPRITE_W, 0, SPRITE_W, SPRITE_H, x, y, SPRITE_W, SPRITE_H);
  }

  const atDesk = (actor: Actor) => actor.machine.place === "desk" && actor.machine.state !== "walk";

  function drawDeskGroup(index: number, owner: Actor | undefined): void {
    const spot = room.desks[index];
    const home = owner && atDesk(owner) ? owner : undefined;
    ctx.drawImage(chair(), spot.x, spot.y - 3);
    const item = owner ? owner.look.deskItem : 0;
    const desk = () => ctx.drawImage(deskSprite(item), spot.x - 2, spot.y - 2);
    if (!home) {
      desk();
      return;
    }
    const sheet = sheetOf(home);
    if (!sheet) {
      desk();
      return;
    }
    const sx = spot.x + 2;
    const sy = spot.y - 7;
    const state = home.machine.state;
    const cheering = home.cheerTicks > 0;
    const beat = reducedMotion ? 0 : tick;
    const talking = home.talkTicks > 0;
    if (cheering) {
      frameOf(sheet, CYCLES.cheer[beat % 4], sx, sy);
      desk();
      drawDone(ctx, sx, sy, beat);
    } else if (state === "type") {
      drawScreenGlow(ctx, spot.x, spot.y, beat, dark);
      const bob = beat % 4 === 1 ? 1 : 0;
      frameOf(sheet, CYCLES.type[beat % 4], sx, sy + bob);
      desk();
      drawScreen(ctx, spot.x, spot.y, "type", beat);
      const palette = paletteFor(home.look);
      drawHands(ctx, spot.x, spot.y, palette.a, palette.s, beat);
    } else if (state === "error") {
      frameOf(sheet, CYCLES.error[beat % 4], sx, sy);
      desk();
      drawScreen(ctx, spot.x, spot.y, "error", beat);
      drawAlert(ctx, sx, sy, beat);
    } else if (state === "wait") {
      // Only in reduced motion: the character stays seated and a bell shows the wait.
      frameOf(sheet, FRAME.frontStand, sx, sy);
      desk();
      drawWaitBell(ctx, sx, sy, 0);
    } else {
      // Asleep: the body behind the desk, the head resting on it.
      const body = SPRITE_H - HEAD_HEIGHT;
      const src = FRAME.asleep * SPRITE_W;
      ctx.drawImage(sheet, src, HEAD_HEIGHT, SPRITE_W, body, sx, sy + HEAD_HEIGHT, SPRITE_W, body);
      desk();
      const breath = beat % 4 >= 2 ? 1 : 0;
      ctx.drawImage(
        sheet,
        src,
        0,
        SPRITE_W,
        HEAD_HEIGHT,
        sx - 1,
        sy + 7 + breath,
        SPRITE_W,
        HEAD_HEIGHT,
      );
      if (!talking) drawSleep(ctx, sx, sy + 7, beat);
    }
    if (talking && !cheering) drawTalk(ctx, sx, sy, beat);
  }

  function drawStander(actor: Actor): void {
    const sheet = sheetOf(actor);
    if (!sheet) return;
    const sx = Math.round(actor.x) - SPRITE_W / 2;
    const sy = Math.round(actor.y) - SPRITE_H;
    const beat = reducedMotion ? 0 : tick;
    drawShadow(ctx, Math.round(actor.x), Math.round(actor.y));
    const state = actor.machine.state;
    if (state === "walk") {
      const cycle =
        actor.facing === "down"
          ? CYCLES.walkDown
          : actor.facing === "up"
            ? CYCLES.walkUp
            : actor.facing === "left"
              ? CYCLES.walkLeft
              : CYCLES.walkRight;
      frameOf(sheet, cycle[Math.floor(actor.walked / 5) % 4], sx, sy);
    } else if (actor.cheerTicks > 0) {
      frameOf(sheet, CYCLES.cheer[beat % 4], sx, sy);
      drawDone(ctx, sx, sy, beat);
    } else if (state === "wait") {
      frameOf(sheet, CYCLES.wait[beat % 4], sx, sy);
      drawWaitBell(ctx, sx, sy, beat);
    } else if (actor.machine.place === "visit") {
      frameOf(sheet, FRAME.leftStand, sx, sy);
      drawTalk(ctx, sx, sy, beat);
    } else {
      frameOf(sheet, FRAME.frontStand, sx, sy);
    }
  }

  function boxFor(actor: Actor): Box {
    if (atDesk(actor)) {
      const spot = room.desks[actor.desk];
      if (spot) return { x: spot.x, y: spot.y - 8, w: 32, h: 41 };
    }
    return { x: Math.round(actor.x) - 8, y: Math.round(actor.y) - SPRITE_H, w: 16, h: SPRITE_H };
  }

  function draw(): void {
    newPeopleUntil = performance.now() + NEW_PEOPLE_MS;
    peopleMissing = false;
    if (backgroundStale) drawBackground();
    ctx.drawImage(background, 0, 0);
    type Item = { base: number; desk: number; actor: Actor | undefined };
    const items: Item[] = room.desks.map((spot, index) => ({
      base: spot.y + 2 * TILE,
      desk: index,
      actor: actors[index],
    }));
    for (const actor of actors) {
      if (!atDesk(actor)) items.push({ base: actor.y, desk: -1, actor });
    }
    items.sort((left, right) => left.base - right.base);
    for (const item of items) {
      if (item.desk >= 0) drawDeskGroup(item.desk, item.actor);
      else if (item.actor) drawStander(item.actor);
    }
    const marked = highlight ? byId.get(highlight) : undefined;
    if (marked) {
      const area = boxFor(marked);
      drawHighlight(ctx, area.x - 1, area.y - 1, area.w + 2, area.h + 2);
    }
    dirty = peopleMissing;
  }

  function fail(error: unknown): void {
    failed = true;
    stop();
    options.onError?.(error);
  }

  function frame(time: number): void {
    frameId = null;
    if (!active || failed) return;
    try {
      const seconds = lastFrameAt ? Math.min(0.1, (time - lastFrameAt) / 1000) : 0;
      lastFrameAt = time;
      if (walking()) {
        for (const actor of actors) {
          if (actor.machine.state === "walk") walk(actor, seconds);
        }
        dirty = true;
      }
      if (dirty) draw();
      if (walking() || dirty) schedule();
      else lastFrameAt = 0;
    } catch (error) {
      fail(error);
    }
  }

  function schedule(): void {
    if (!active || failed || frameId !== null) return;
    frameId = requestAnimationFrame(frame);
  }

  function endSigns(actor: Actor): boolean {
    let changed = false;
    if (actor.cheerTicks > 0) {
      actor.cheerTicks = 0;
      changed = true;
    }
    if (actor.talkTicks > 0) {
      actor.talkTicks = 0;
      actor.visits.shift();
      refresh(actor);
      changed = true;
    }
    return changed;
  }

  function onTick(): void {
    if (!active || failed) return;
    try {
      tick++;
      for (const actor of actors) {
        if (actor.cheerTicks > 0) actor.cheerTicks--;
        if (actor.talkTicks > 0 && actor.machine.state !== "walk") {
          actor.talkTicks--;
          if (actor.talkTicks === 0) {
            actor.visits.shift();
            refresh(actor);
          }
        }
      }
      const time = now();
      const nextPhase = dayPhase(time.getHours());
      if (nextPhase !== phase || time.getMinutes() !== minute) {
        phase = nextPhase;
        minute = time.getMinutes();
        backgroundStale = true;
      }
      dirty = true;
      schedule();
    } catch (error) {
      fail(error);
    }
  }

  /** Reduced motion has no ticking timer: one timeout takes the short signs away again. */
  function armSignTimeout(): void {
    if (!active || !reducedMotion || signTimeout !== null) return;
    signTimeout = setTimeout(() => {
      signTimeout = null;
      let changed = false;
      for (const actor of actors) changed = endSigns(actor) || changed;
      if (changed) {
        dirty = true;
        schedule();
      }
    }, SIGN_MS);
  }

  function stop(): void {
    if (frameId !== null) cancelAnimationFrame(frameId);
    frameId = null;
    if (timerId !== null) clearInterval(timerId);
    timerId = null;
    if (signTimeout !== null) clearTimeout(signTimeout);
    signTimeout = null;
    lastFrameAt = 0;
  }

  function start(): void {
    stop();
    if (!active || failed || disposed) return;
    // Whatever happened while nobody looked: everyone is simply where they should be now.
    for (const actor of actors) {
      actor.cheerTicks = 0;
      if (actor.talkTicks > 0 || actor.visits.length > 0) {
        actor.talkTicks = 0;
        actor.visits = [];
      }
      refresh(actor);
      settle(actor);
    }
    const time = now();
    phase = dayPhase(time.getHours());
    minute = time.getMinutes();
    backgroundStale = true;
    dirty = true;
    if (!reducedMotion) timerId = setInterval(onTick, TICK_MS);
    schedule();
  }

  return {
    setCrew(crew) {
      const perRowBefore = room.desksPerRow;
      const known = new Map(actors.map((actor) => [actor.id, actor]));
      const sameOrder =
        crew.length === actors.length &&
        crew.every((member, index) => actors[index].id === member.id);
      actors = crew.map((member, index) => {
        const existing = known.get(member.id);
        if (existing) {
          existing.status = member.status;
          existing.desk = index;
          return existing;
        }
        return {
          id: member.id,
          look: lookFor(member.id),
          sheet: null,
          status: member.status,
          machine: START,
          desk: index,
          x: 0,
          y: 0,
          facing: "down",
          path: [],
          tile: null,
          slot: -1,
          visits: [],
          talkTicks: 0,
          cheerTicks: 0,
          walked: 0,
        } satisfies Actor;
      });
      byId.clear();
      for (const actor of actors) byId.set(actor.id, actor);
      if (!sameOrder) {
        room = layoutOffice(actors.length, desksPerRow);
        if (room.desksPerRow !== perRowBefore || canvas.width !== room.width) sizeCanvas();
        if (canvas.height !== room.height) sizeCanvas();
        // Desks moved: nobody walks through a room that just changed shape.
        for (const actor of actors) {
          refresh(actor);
          settle(actor);
        }
      } else {
        for (const actor of actors) refresh(actor);
      }
      dirty = true;
      schedule();
    },
    setFinished(count) {
      if (count === finished) return;
      const up = count > finished && finished > 0;
      finished = count;
      if (up) {
        clearTimeout(tickTimer);
        tickTimer = setTimeout(() => {
          tickTimer = undefined;
          backgroundStale = true;
          dirty = true;
          schedule();
        }, 900);
      }
      backgroundStale = true;
      dirty = true;
      schedule();
    },
    setDark(next) {
      if (next === dark) return;
      dark = next;
      backgroundStale = true;
      dirty = true;
      schedule();
    },
    setReducedMotion(next) {
      if (next === reducedMotion) return;
      reducedMotion = next;
      for (const actor of actors) {
        refresh(actor);
        settle(actor);
      }
      if (active) start();
    },
    setDesksPerRow(next) {
      if (next === desksPerRow) return;
      desksPerRow = next;
      const nextRoom = layoutOffice(actors.length, desksPerRow);
      if (nextRoom.desksPerRow === room.desksPerRow) return;
      room = nextRoom;
      sizeCanvas();
      for (const actor of actors) {
        actor.slot = -1;
        settle(actor);
      }
      schedule();
    },
    say(fromId, toId) {
      const actor = byId.get(fromId);
      if (!active || !actor || fromId === toId || !byId.has(toId)) return;
      if (reducedMotion) {
        // No walking: a speech bubble at the desk for a few seconds.
        actor.talkTicks = TALK_TICKS;
        dirty = true;
        armSignTimeout();
        schedule();
        return;
      }
      if (actor.visits.includes(toId) || actor.visits.length >= 3) return;
      actor.visits.push(toId);
      refresh(actor);
      schedule();
    },
    cheer(id) {
      const actor = byId.get(id);
      if (!active || !actor) return;
      actor.cheerTicks = CHEER_TICKS;
      dirty = true;
      armSignTimeout();
      schedule();
    },
    setHighlight(id) {
      if (id === highlight) return;
      highlight = id;
      dirty = true;
      schedule();
    },
    setActive(next) {
      if (disposed || next === active) return;
      active = next;
      if (active) start();
      else stop();
    },
    hit(x, y) {
      const inside = (area: Box) =>
        x >= area.x && x < area.x + area.w && y >= area.y && y < area.y + area.h;
      const standing = actors.filter((actor) => !atDesk(actor)).sort((a, b) => b.y - a.y);
      for (const actor of standing) if (inside(boxFor(actor))) return actor.id;
      for (const actor of actors) if (atDesk(actor) && inside(boxFor(actor))) return actor.id;
      return null;
    },
    boxOf(id) {
      const actor = byId.get(id);
      return actor ? boxFor(actor) : null;
    },
    stateOf(id) {
      const actor = byId.get(id);
      if (!actor) return null;
      return {
        state: actor.machine.state,
        place: actor.machine.place,
        activity: activityOf({ status: actor.status, visiting: actor.visits.length > 0 }),
      };
    },
    layout: () => room,
    running: () => ({
      timer: timerId !== null,
      frame: frameId !== null,
      timeout: signTimeout !== null,
    }),
    dispose() {
      clearTimeout(tickTimer);
      disposed = true;
      active = false;
      stop();
      actors = [];
      byId.clear();
      deskSprites.clear();
    },
  };
}
