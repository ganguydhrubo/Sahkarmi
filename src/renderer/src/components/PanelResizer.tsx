import { createSignal, onCleanup, onMount } from "solid-js";

const KEY_STEP = 12;

interface PanelResizerProps {
  label: string;
  controls: string;
  direction: "left" | "right";
  value: number;
  defaultValue: number;
  min: number;
  max: number | (() => number);
  onResize: (value: number) => void;
  onResizeEnd: (value: number) => void;
  class?: string;
}

/** Reads a stored panel width; falls back when nothing numeric is stored. */
export function readPanelWidth(key: string, fallback: number, min: number, max: number): number {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(key);
  } catch {
    return fallback;
  }
  const parsed = raw === null ? Number.NaN : Number.parseFloat(raw);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

/** Stores a panel width as a whole number. */
export function savePanelWidth(key: string, value: number): void {
  try {
    window.localStorage.setItem(key, String(Math.round(value)));
  } catch {
    // Storage may be unavailable; the width simply is not remembered.
  }
}

interface ActiveDrag {
  pointerId: number;
  originX: number;
  originWidth: number;
  latest: number;
  stop: (finalWidth: number) => void;
}

export function PanelResizer(props: PanelResizerProps) {
  let handle: HTMLHRElement | undefined;
  const [dragging, setDragging] = createSignal(false);
  let drag: ActiveDrag | null = null;

  const upper = () => {
    const limit = typeof props.max === "function" ? props.max() : props.max;
    return Math.max(props.min, limit);
  };
  const bound = (width: number) => Math.round(Math.min(upper(), Math.max(props.min, width)));

  const commit = (width: number) => {
    const next = bound(width);
    props.onResize(next);
    props.onResizeEnd(next);
  };

  const widthAt = (state: ActiveDrag, clientX: number) => {
    const moved = clientX - state.originX;
    return bound(
      props.direction === "left" ? state.originWidth + moved : state.originWidth - moved,
    );
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const grow = props.direction === "left" ? KEY_STEP : -KEY_STEP;
    let target: number | null = null;
    switch (event.key) {
      case "Home":
        target = props.min;
        break;
      case "End":
        target = upper();
        break;
      case "ArrowRight":
        target = props.value + grow;
        break;
      case "ArrowLeft":
        target = props.value - grow;
        break;
      default:
        return;
    }
    event.preventDefault();
    event.stopPropagation();
    commit(target);
  };

  const onDoubleClick = (event: MouseEvent) => {
    event.preventDefault();
    commit(props.defaultValue);
  };

  const startDrag = (event: PointerEvent) => {
    if (event.button !== 0) return;
    event.preventDefault();
    if (drag) drag.stop(drag.latest);

    const pointerId = event.pointerId;
    const element = handle;
    try {
      element?.setPointerCapture?.(pointerId);
    } catch {
      // Capture is optional.
    }

    const onMove = (move: PointerEvent) => {
      if (!drag || move.pointerId !== pointerId) return;
      drag.latest = widthAt(drag, move.clientX);
      props.onResize(drag.latest);
    };
    const onUp = (up: PointerEvent) => {
      if (!drag || up.pointerId !== pointerId) return;
      drag.stop(widthAt(drag, up.clientX));
    };
    const onCancel = (cancel: PointerEvent) => {
      if (!drag || cancel.pointerId !== pointerId) return;
      drag.stop(drag.latest);
    };
    const onBlur = () => {
      if (drag) drag.stop(drag.latest);
    };

    const state: ActiveDrag = {
      pointerId,
      originX: event.clientX,
      originWidth: props.value,
      latest: bound(props.value),
      stop: (finalWidth) => {
        if (drag !== state) return;
        drag = null;
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onCancel);
        window.removeEventListener("blur", onBlur);
        document.documentElement.classList.remove("panel-resizing");
        setDragging(false);
        try {
          if (element?.hasPointerCapture?.(pointerId)) element.releasePointerCapture(pointerId);
        } catch {
          // Ignore capture errors.
        }
        props.onResize(finalWidth);
        props.onResizeEnd(finalWidth);
      },
    };
    drag = state;
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    window.addEventListener("blur", onBlur);
    document.documentElement.classList.add("panel-resizing");
    setDragging(true);
  };

  const keepInBounds = () => {
    const current = props.value;
    const next = bound(current);
    if (current < props.min || current > upper()) commit(next);
  };

  onMount(() => {
    keepInBounds();
    window.addEventListener("resize", keepInBounds);
    let observer: ResizeObserver | undefined;
    const parent = handle?.parentElement;
    if (parent && typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(() => keepInBounds());
      observer.observe(parent);
    }
    onCleanup(() => {
      window.removeEventListener("resize", keepInBounds);
      observer?.disconnect();
    });
  });

  onCleanup(() => {
    if (drag) drag.stop(drag.latest);
  });

  return (
    <hr
      ref={handle}
      class={[
        "panel-resizer",
        "no-drag",
        dragging() ? "panel-resizer-active" : "",
        props.class ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
      tabindex="0"
      aria-label={props.label}
      aria-controls={props.controls}
      aria-orientation="vertical"
      aria-valuemin={props.min}
      aria-valuemax={upper()}
      aria-valuenow={props.value}
      aria-valuetext={`${props.value}px`}
      onKeyDown={onKeyDown}
      onDblClick={onDoubleClick}
      onPointerDown={startDrag}
    />
  );
}
