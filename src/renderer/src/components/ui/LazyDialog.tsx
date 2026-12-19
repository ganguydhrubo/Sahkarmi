import { lazy, Suspense } from "solid-js";
import type { DialogProps } from "./Dialog";

/**
 * The shared Dialog for code on the first screen (sidebar, voice button, permission card): it
 * loads just after start-up instead of in the start-up script, so start-up stays small. It is
 * fetched at once, so it is ready long before anyone opens a dialog.
 */
const Loaded = lazy(() => import("./Dialog").then((module) => ({ default: module.Dialog })));
void Loaded.preload();

export function LazyDialog(props: DialogProps) {
  return (
    <Suspense>
      <Loaded {...props} />
    </Suspense>
  );
}
