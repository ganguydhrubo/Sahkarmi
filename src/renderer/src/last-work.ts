import type { QueueDelivery, QueueSnapshot } from "../../shared/ipc";

export function newestDelivery(queue: QueueSnapshot | undefined): QueueDelivery | undefined {
  return queue?.deliveries.reduce<QueueDelivery | undefined>(
    (latest, delivery) => (!latest || delivery.createdAt > latest.createdAt ? delivery : latest),
    undefined,
  );
}

/** The last task was cut short: the coworker is free, but "Available" would hide that (point 12). */
export function lastWorkStopped(queue: QueueSnapshot | undefined): boolean {
  return newestDelivery(queue)?.status === "interrupted";
}
