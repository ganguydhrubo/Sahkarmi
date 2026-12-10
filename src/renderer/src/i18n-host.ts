/** Settings → Phone → Same Wi-Fi (the Host): use this PC from the owner's phone. "setHost" is kept as search words. */
export const hostEn = {
  setHost: "Phone & Host",
  setDescHost: "Approve requests, chat and run routines from your phone. Free and private.",
  hostTitle: "Use Sahkarmi from your phone",
  hostLead:
    "Approve requests, chat with your coworkers and run routines from your phone, iPhone or Android. Free and private: your phone talks straight to this PC.",
  hostStep1Pc: "On this PC",
  hostStep1Phone: "On your phone",
  hostStep1PhoneHint: "Point your phone camera here. It opens the App Store or Google Play.",
  hostStep1Same:
    "Open Tailscale on both and sign in with the same account (Google, Apple or Microsoft).",
  hostChecking: "Checking…",
  hostStep2Summary: "Linked privately to your devices",
  hostAdvanced: "Advanced: use my own address",
  hostHomeScreen:
    "Tip: keep it on your home screen like an app. iPhone (Safari): Share, then Add to Home Screen. Android (Chrome): ⋮, then Add to Home screen.",
  hostStep1PcHint: "Opens Tailscale's website. Install it, then sign in.",
  hostOnSetup: "On: finish the steps below",
  hostStep2SummaryOwn: "Using your own address",
  hostPhoneNoTailscale: "Phone doesn't have Tailscale yet? Scan this first",
  hostSafetyOwn:
    "You use your own address, so who can open it depends on that service: make sure it is not open to everyone. Each phone still needs its own pairing key, risky actions still wait for your Approve, and every phone action is listed here.",
  hostSwitch: "Sahkarmi Host",
  hostOn: "On: ready for your phone",
  hostStarting: "Starting…",
  hostOff: "Off",
  hostOffHint: "Turn it on to get started. It takes about 3 minutes, once.",
  hostStepsTitle: "3 easy steps · about 3 minutes, only once",
  hostStepDone: "Done",
  hostStep1: "Get the free Tailscale app",
  hostStep1Hint:
    "Tailscale is a free app that links your own devices privately. Install it on both, and sign in with the same account (Google works).",
  hostStep1Missing: "Tailscale is not on this PC yet.",
  hostStep1SignIn: "Installed. Open Tailscale from the tray and sign in.",
  hostStep1Connected: "Connected as {name}",
  hostGetTailscale: "Get Tailscale (free)",
  hostCheckAgain: "Check again",
  hostStep2: "Link this PC to your phone",
  hostStep2Hint: "One click. Only your own devices can open it, never the internet.",
  hostSetUp: "Set it up for me",
  hostSettingUp: "Setting up…",
  hostAllowOnce:
    "Tailscale opened a page in your browser. Press Enable there (once), then press Set it up for me again.",
  hostAddress: "Phone address",
  hostOwnAddress: "Use my own address instead",
  hostOwnAddressHint:
    "For a Cloudflare Tunnel or another https address that forwards to this PC. Leave empty to use Tailscale.",
  hostAddressPlaceholder: "https://my-pc.tail1234.ts.net",
  hostSave: "Save",
  hostStep3: "Pair your phone",
  hostStep3Hint:
    "Open your phone camera and point it at this code. Sahkarmi opens and pairs by itself.",
  hostPair: "Pair a phone",
  hostPairAnother: "Pair another phone",
  hostPairCode: "Camera not working? Type the code instead",
  hostPairExpires: "Expires in {time}",
  hostPairCancel: "Cancel",
  hostPaired: "Paired: {name}. Your phone is ready.",
  hostPhones: "Paired phones",
  hostNoPhones: "No phone paired yet.",
  hostPairedOn: "Paired {when}",
  hostLastUsed: "last used {when}",
  hostRemove: "Remove",
  hostRemoveConfirm: "Remove {name}? It stops working at once. You can pair it again later.",
  hostStartWithWindows: "Start with Windows, hidden in the tray",
  hostStartWithWindowsHint:
    "Your phone can reach this PC after a restart without you opening Sahkarmi. Keep the PC on and plugged in.",
  hostStoreStartup:
    "To start with Windows: Windows Settings → Apps → Startup, then switch Sahkarmi on.",
  hostTrayNote:
    "Closing the window keeps Sahkarmi Host running in the tray. Quit from the tray icon.",
  hostActivity: "Recent phone activity",
  hostActivityPaired: "Paired",
  hostActivityMessage: "Sent a message",
  hostActivityApproved: "Approved",
  hostActivityRejected: "Rejected",
  hostActivityRoutine: "Ran a routine",
  hostActivityUnpaired: "Unpaired itself",
  hostActivityRemoved: "Removed",
  hostSafety:
    "Safe by design: the page is private to your devices, each phone has its own key you can remove, risky actions still wait for your Approve, and every phone action is listed here.",
};

export type HostDictionary = Record<keyof typeof hostEn, string>;
