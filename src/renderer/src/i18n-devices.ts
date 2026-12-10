/** Settings > Devices: what is plugged in, drivers and problems, in plain words. */
export const devicesEn = {
  setDevices: "Devices",
  setDescDevices: "What is plugged into this PC, its drivers, and what is not working.",
  devIntro:
    "Everything plugged into this PC: printers, cameras, USB drives, Bluetooth, sound, screens and network. Devices that are not working come first, with what to do.",
  devSafe:
    "Read-only. Sahkarmi never installs drivers or firmware and never needs admin. Coworkers can read this list when you ask them about a device.",
  devUnsupported: "Devices works on Windows for now.",
  devCheck: "Check now",
  devChecking: "Checking… (a few seconds)",
  devCheckedAt: "Checked {when}",
  devNever: "Not checked yet.",
  devProblemsTitle: "Not working",
  devNoProblems: "Every device is working.",
  devMainTitle: "Devices",
  devShowAll: "Show Windows' system devices too",
  devSearch: "Search devices",
  devHistoryTitle: "Plugged in and removed",
  devHistoryEmpty:
    "Nothing yet. Sahkarmi checks now and then and lists devices plugged in, removed or not working.",
  devDriver: "Driver {version}",
  devSigned: "signed by {signer}",
  devUnsigned: "driver not signed",
  devNoDriverInfo: "No driver details",
  devProbNoDriver: "Driver missing.",
  devProbDisabled: "Switched off.",
  devProbRestart: "Needs a restart.",
  devProbBlocked: "Driver blocked by Windows.",
  devProbNotWorking: "Not working.",
  devFixNoDriver:
    "Open Windows Update → Advanced options → Optional updates, or get the driver from the maker's website.",
  devFixDisabled: "Open Device Manager, right-click it and choose Enable device.",
  devFixRestart: "Restart the PC.",
  devFixBlocked:
    "Windows blocked its driver for safety. Get a newer driver from the maker's website.",
  devFixNotWorking:
    "Unplug it and plug it in again. If that does not help, restart the PC and check Windows Update.",
  devEvConnected: "Plugged in",
  devEvRemoved: "Removed",
  devEvProblem: "Stopped working",
  devEvFixed: "Working again",
};

export type DevicesDictionary = Record<keyof typeof devicesEn, string>;
