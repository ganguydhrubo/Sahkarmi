import { fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { EmailDesktopApi, EmailStatus } from "../../../shared/ipc";
import { EmailSettings } from "./EmailSettings";
import { PhoneSettings } from "./PhoneSettings";

const off: EmailStatus = {
  configured: false,
  connected: false,
  address: null,
  imapHost: null,
  smtpHost: null,
  coworkerId: null,
  lastMailAt: null,
  error: null,
};

function install(overrides: Partial<EmailDesktopApi> = {}) {
  const email: EmailDesktopApi = {
    status: vi.fn(async () => off),
    save: vi.fn(async () => ({
      ...off,
      configured: true,
      connected: true,
      address: "asha@gmail.com",
    })),
    setCoworker: vi.fn(async () => off),
    remove: vi.fn(async () => off),
    ...overrides,
  };
  Object.defineProperty(window, "sahkarmi", {
    value: {
      email,
      telegram: { status: vi.fn(async () => ({ configured: false, paired: false })) },
    },
    configurable: true,
    writable: true,
  });
  return email;
}

afterEach(() => vi.restoreAllMocks());

describe("PhoneSettings", () => {
  it("offers three plain ways: Telegram, Email, Same Wi-Fi or Tailscale", async () => {
    install();
    render(() => <PhoneSettings bots={[]} initial="email" />);
    for (const name of ["Telegram", "Email", "Same Wi-Fi or Tailscale"]) {
      expect(screen.getByRole("button", { name })).toBeTruthy();
    }
    expect(screen.getByRole("button", { name: "Email" }).getAttribute("aria-pressed")).toBe("true");
    expect(await screen.findByLabelText("Your email address")).toBeTruthy();
  });
});

describe("EmailSettings", () => {
  it("lets no coworker into the mailbox until the owner chooses one", async () => {
    const on = { ...off, configured: true, connected: true, address: "me@home.example" };
    const setReaders = vi.fn(async (readers: string) => ({ ...on, readers }));
    install({ status: vi.fn(async () => on), setReaders });
    render(() => <EmailSettings bots={[]} />);
    const choice = (await screen.findByLabelText(/Who may use this mailbox/)) as HTMLSelectElement;
    expect(choice.value).toBe("none");
    fireEvent.change(choice, { target: { value: "all" } });
    await waitFor(() => expect(setReaders).toHaveBeenCalledWith("all"));
  });

  it("picks Gmail from the address and connects with its servers; the password leaves the screen", async () => {
    const email = install();
    render(() => <EmailSettings bots={[]} />);
    fireEvent.input(await screen.findByLabelText("Your email address"), {
      target: { value: "asha@gmail.com" },
    });
    expect((screen.getByLabelText("Mail provider") as HTMLSelectElement).value).toBe("gmail");
    expect(screen.getByText("https://myaccount.google.com/apppasswords")).toBeTruthy();
    const password = screen.getByLabelText("App password") as HTMLInputElement;
    fireEvent.input(password, { target: { value: "abcd efgh ijkl mnop" } });
    fireEvent.click(screen.getByRole("button", { name: "Connect" }));
    await waitFor(() =>
      expect(email.save).toHaveBeenCalledWith(
        expect.objectContaining({
          address: "asha@gmail.com",
          password: "abcd efgh ijkl mnop",
          imapHost: "imap.gmail.com",
          imapPort: 993,
          smtpHost: "smtp.gmail.com",
          smtpPort: 465,
        }),
      ),
    );
    expect(await screen.findByText(/Connected as asha@gmail.com/)).toBeTruthy();
    expect(document.body.innerHTML).not.toContain("abcd efgh ijkl mnop");
  });

  it("says plainly that Outlook needs a sign-in Sahkarmi does not have", async () => {
    install();
    render(() => <EmailSettings bots={[]} />);
    fireEvent.input(await screen.findByLabelText("Your email address"), {
      target: { value: "asha@outlook.com" },
    });
    expect(screen.getByRole("alert").textContent).toMatch(/Outlook, Hotmail and Microsoft 365/);
  });

  it("lets the owner type the servers for any other provider", async () => {
    install();
    render(() => <EmailSettings bots={[]} />);
    fireEvent.change(await screen.findByLabelText("Mail provider"), { target: { value: "" } });
    expect(screen.getByLabelText("Incoming server (IMAP)")).toBeTruthy();
    expect(screen.getByLabelText("Outgoing server (SMTP)")).toBeTruthy();
  });
});
