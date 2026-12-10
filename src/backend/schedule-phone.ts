import type { ScheduledTask } from "../shared/ipc";
import { type DeliveryWaitPort, waitForDelivery } from "./delivery-wait";

/** A scheduled task waits this long for its reply before the phone hears that it did not finish. */
export const SCHEDULE_PHONE_WAIT_MS = 30 * 60_000;
/** The phone gets the start of a long reply; the whole reply stays in the chat. */
export const PHONE_REPLY_LIMIT = 3_500;

export interface PhoneChannel {
  /** True when a phone is connected (Telegram paired today; email later). */
  phoneReady: () => boolean;
  send: (text: string) => Promise<void>;
}

/** The message the phone gets for one scheduled run. Plain words, no technical detail. */
export function schedulePhoneText(
  task: Pick<ScheduledTask, "text"> & { botName: string },
  outcome: { ok: boolean; reply: string | null },
): string {
  const who = task.botName || "Your coworker";
  const job = task.text.length > 120 ? `${task.text.slice(0, 117)}…` : task.text;
  if (!outcome.ok) {
    return `🗓 ${who} could not finish today's "${job}". Open Sahkarmi to see why and run it again.`;
  }
  const reply = (outcome.reply ?? "").trim();
  if (!reply) return `🗓 ${who} finished "${job}". The result is in Sahkarmi.`;
  const body =
    reply.length > PHONE_REPLY_LIMIT
      ? `${reply.slice(0, PHONE_REPLY_LIMIT)}…\n\n(The full result is in Sahkarmi.)`
      : reply;
  return `🗓 ${who}: "${job}"\n\n${body}`;
}

/**
 * Waits for one scheduled run to finish and sends its result to the owner's phone.
 * Returns false without waiting when no phone is connected.
 */
export async function sendScheduleResultToPhone(
  port: DeliveryWaitPort,
  task: Pick<ScheduledTask, "botId" | "text"> & { botName: string },
  deliveryId: string,
  phone: PhoneChannel,
  timeoutMs = SCHEDULE_PHONE_WAIT_MS,
): Promise<boolean> {
  if (!phone.phoneReady()) return false;
  const outcome = await waitForDelivery(port, task.botId, deliveryId, { timeoutMs });
  if (!phone.phoneReady()) return false;
  await phone.send(schedulePhoneText(task, outcome));
  return true;
}
