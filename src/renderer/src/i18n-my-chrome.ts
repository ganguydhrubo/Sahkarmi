/** Settings → My Chrome: coworkers work in the owner's own Chrome through the Sahkarmi extension. */
export const myChromeEn = {
  setMyChrome: "My Chrome",
  setDescMyChrome: "Let coworkers use your own Chrome, where you are already signed in.",
  myChromeTitle: "Use your own Chrome",
  myChromeLead:
    "Coworkers open their own Sahkarmi window in your Chrome, so the sites you are already signed in to just work. Your other windows and tabs are never seen or touched.",
  myChromeSwitch: "My Chrome",
  myChromeOff: "Off: coworkers use Sahkarmi's own browser",
  myChromeWaiting: "On: waiting for the Chrome extension",
  myChromeLinked: "On: linked to your Chrome",
  myChromeRestart: "Restart Sahkarmi to apply this change.",
  myChromeStep1: "Add the Sahkarmi extension to Chrome",
  myChromeStep1Hint:
    "In Chrome open chrome://extensions, turn on Developer mode (top right), click Load unpacked and pick this folder.",
  myChromeOpenFolder: "Open the extension folder",
  myChromeStep2: "Link it with this code",
  myChromeStep2Hint: "Click the Sahkarmi extension in Chrome's toolbar and type this code.",
  myChromeCopy: "Copy code",
  myChromeCopied: "Copied",
  myChromeNewCode: "New code",
  myChromeSafety:
    "The extension talks only to Sahkarmi on this computer (127.0.0.1). Coworkers still ask before anything is posted, sent or paid. Chrome shows a bar while Sahkarmi works in its window; that is normal.",
};

export type MyChromeDictionary = Record<keyof typeof myChromeEn, string>;
