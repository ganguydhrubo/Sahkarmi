import { openDiveOn } from "../shared/open-dive";
import { handleTrusted } from "./trusted-ipc";

/** A request that belongs to a call: refused while Open Dive is not part of the app. */
export function handleCall<Arguments extends unknown[], Result>(
  channel: string,
  handler: (...args: Arguments) => Result,
): void {
  handleTrusted(channel, (...args: Arguments) => {
    if (!openDiveOn()) throw new Error("Open Dive is not part of this version.");
    return handler(...args);
  });
}
