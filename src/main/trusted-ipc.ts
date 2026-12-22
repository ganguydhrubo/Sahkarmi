import { ipcMain } from "electron";
import { watchDoing } from "./stall-watch";
import { isTrustedRendererUrl } from "./trusted-renderer";

const UNTRUSTED_MESSAGE = "Rejected IPC request from an untrusted renderer.";

type InvokeEventLike = { senderFrame?: { url?: string } | null };

/** Register an `ipcMain.handle` channel that only Sahkarmi's own window may call. */
export function handleTrusted<Arguments extends unknown[], Result>(
  channel: string,
  handler: (...args: Arguments) => Result,
): void {
  ipcMain.handle(channel, (event, ...args) => {
    const senderUrl = (event as InvokeEventLike).senderFrame?.url;
    if (!isTrustedRendererUrl(senderUrl)) {
      throw new Error(UNTRUSTED_MESSAGE);
    }
    // A stall inside a handler is reported with this channel's name (stall-watch.ts).
    return watchDoing(`ipc:${channel}`, () => handler(...(args as Arguments)));
  });
}
