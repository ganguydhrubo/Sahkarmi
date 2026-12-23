import type { AgentService } from "../backend/agent-service";
import { ChannelRegistry, TelegramChannel } from "../backend/channels/channel";
import { EmailChannel } from "../backend/channels/email-channel";
import { imapSmtpTransport } from "../backend/channels/imap-smtp";
import type { SecretCodec } from "../backend/secret-store";
import type { TelegramBridge } from "../backend/telegram-bridge";
import { IPC_CHANNELS } from "../shared/ipc";
import { handleTrusted } from "./trusted-ipc";
import { afterThing, depthSource, noteUsage } from "./usage-hooks";

/**
 * The two phone channels behind one registry: Telegram (its bridge untouched) and the owner's
 * own mailbox. Anything that wants to reach the owner away from the desk calls
 * `channels.sendToOwner(text, subject)` and reaches every channel they connected.
 *
 * Hook for the morning brief (0.41 item 6): send it with `phoneChannels.channels.sendToOwner`.
 */
export interface PhoneChannels {
  channels: ChannelRegistry;
  email: EmailChannel | null;
}

export function setUpPhoneChannels(input: {
  userDataPath: string;
  telegram: TelegramBridge;
  service: AgentService;
  codec: SecretCodec | null;
  ceos: () => Array<{ id: string; name: string; role: string }>;
  log: (level: "info" | "warn" | "error", message: string, detail?: unknown) => void;
}): PhoneChannels {
  const channels = new ChannelRegistry((message, detail) => input.log("warn", message, detail));
  channels.register(new TelegramChannel(input.telegram));
  const { service } = input;
  // Without the OS secret store the app password could not be locked, so email stays off.
  const email = input.codec
    ? new EmailChannel({
        userDataPath: input.userDataPath,
        codec: input.codec,
        transport: imapSmtpTransport,
        log: input.log,
        // The same calls Telegram and the desktop use: one store, one policy, one audit trail.
        agent: {
          listBots: () => service.listBots(),
          ceos: input.ceos,
          sendMessage: async (message) => {
            const receipt = await service.sendMessage({ ...message, via: "email" });
            // Counts only: a message came in by email (anonymous usage data).
            noteUsage("message_sent", {
              count: 1,
              image: 0,
              document: 0,
              spreadsheet: 0,
              other: 0,
              start: "phone",
            });
            return receipt;
          },
          readConversation: (botId) => service.readConversation(botId),
          subscribe: (listener) => {
            service.on("event", listener);
            return () => service.off("event", listener);
          },
          listApprovals: () => service.listApprovals(),
          decideApproval: (decision) => service.decideApproval(decision),
          recordApprovalDelivery: (approvalId, error) =>
            service.recordApprovalDelivery(approvalId, error),
        },
      })
    : null;
  if (email) channels.register(email);
  depthSource("emailOn", () => email?.status().connected ?? false);

  const need = (): EmailChannel => {
    if (!email) throw new Error("Email needs Windows' secure storage, which is not available.");
    return email;
  };
  handleTrusted(IPC_CHANNELS.emailStatus, () => email?.status() ?? null);
  handleTrusted(IPC_CHANNELS.emailSave, (settings: unknown) => {
    if (!settings || typeof settings !== "object") throw new Error("Invalid email settings.");
    const value = settings as Record<string, unknown>;
    const text = (key: string) => (typeof value[key] === "string" ? (value[key] as string) : "");
    const port = (key: string) =>
      typeof value[key] === "number" ? (value[key] as number) : undefined;
    return afterThing(
      need().save({
        address: text("address"),
        user: text("user") || undefined,
        password: text("password") || undefined,
        imapHost: text("imapHost"),
        imapPort: port("imapPort"),
        smtpHost: text("smtpHost"),
        smtpPort: port("smtpPort"),
        coworkerId: text("coworkerId") || undefined,
      }),
      "email-channel",
      "added",
      "custom",
    );
  });
  handleTrusted(IPC_CHANNELS.emailSetCoworker, (choice: unknown) => {
    const botId =
      choice && typeof choice === "object" ? (choice as { botId?: unknown }).botId : null;
    if (typeof botId !== "string" || !botId) throw new Error("Choose a coworker.");
    return need().setCoworker(botId);
  });
  handleTrusted(IPC_CHANNELS.emailSetReaders, (readers: unknown) => {
    const known =
      readers === "none" ||
      readers === "all" ||
      service.listBots().some((bot) => bot.id === readers);
    if (typeof readers !== "string" || !known) throw new Error("Choose a coworker.");
    return need().setReaders(readers);
  });
  handleTrusted(IPC_CHANNELS.emailRemove, () =>
    afterThing(need().remove(), "email-channel", "removed"),
  );
  // The morning brief: the very text the Home card shows, to every channel the owner connected.
  handleTrusted(IPC_CHANNELS.phoneSendBrief, async (input: unknown) => {
    const text = (input as { text?: unknown } | null)?.text;
    if (typeof text !== "string" || !text.trim()) return [];
    const sent = await channels.sendToOwner(text.slice(0, 3_500), "Sahkarmi: your morning brief");
    noteUsage("auto_run", { what: "brief", ok: Array.isArray(sent) ? sent.length > 0 : true });
    return sent;
  });
  return { channels, email };
}
