/** Small line icons used across the chat screen. All are decorative. */

const LINE = {
  "stroke-width": "1.5",
  "stroke-linecap": "round",
  "stroke-linejoin": "round",
} as const;

export function CloseIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" class="size-[14px] fill-none stroke-current">
      <path d="M5 5l10 10M15 5 5 15" {...LINE} />
    </svg>
  );
}

export function StopIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" class="size-[14px] fill-current">
      <rect x="5" y="5" width="10" height="10" rx="2.2" />
    </svg>
  );
}

export function BackIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" class="settings-back-icon fill-none stroke-current">
      <path d="M12 4.5 6.5 10l5.5 5.5" {...LINE} />
    </svg>
  );
}

export function PlusIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" class="size-[14px] fill-none stroke-current">
      <path d="M10 4v12M4 10h12" {...LINE} />
    </svg>
  );
}

export function LinkIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      class="message-link-fallback"
      fill="none"
      stroke="currentColor"
    >
      <path d="M6.8 9.2a2.6 2.6 0 0 0 3.7 0l2.2-2.2a2.6 2.6 0 0 0-3.7-3.7l-.9.9" {...LINE} />
      <path d="M9.2 6.8a2.6 2.6 0 0 0-3.7 0L3.3 9a2.6 2.6 0 0 0 3.7 3.7l.9-.9" {...LINE} />
    </svg>
  );
}

export function FileIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" class="file-icon fill-none stroke-current">
      <path d="M5.5 2.5h6l3.5 3.5v11.5h-9.5z" {...LINE} />
      <path d="M11.5 2.5V6H15M8 10.5h4.5M8 13.5h4.5" {...LINE} />
    </svg>
  );
}

export function ReactionIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20">
      <circle cx="10" cy="10" r="7" />
      <path d="M7 11.8c.8 1 1.8 1.5 3 1.5s2.2-.5 3-1.5M7.6 8.2h.01M12.4 8.2h.01" />
    </svg>
  );
}

export function ReplyIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20">
      <path d="M8 5 3.5 9.5 8 14M4 9.5h7a5 5 0 0 1 5 5v1" />
    </svg>
  );
}

export function MoreIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20">
      <circle cx="5" cy="10" r="1.3" />
      <circle cx="10" cy="10" r="1.3" />
      <circle cx="15" cy="10" r="1.3" />
    </svg>
  );
}

export function CopyIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20">
      <rect x="7" y="7" width="9.5" height="9.5" rx="2" />
      <path d="M13 4.5a1.8 1.8 0 0 0-1.8-1.5H5a2 2 0 0 0-2 2v6.2A1.8 1.8 0 0 0 4.5 13" />
    </svg>
  );
}

export function CheckIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20">
      <path d="m4.5 10.5 3.5 3.5 7.5-8" />
    </svg>
  );
}

export function ComputerIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" class="size-[14px] fill-none stroke-current">
      <rect x="2.5" y="3.5" width="15" height="10" rx="1.6" {...LINE} />
      <path d="M7.5 17h5M10 13.5V17" {...LINE} />
    </svg>
  );
}

/** Hands-on Live in the chat header: a microphone, drawn like the other header icons. */
/** Open Dive's one icon, the top bar's phone (owner: the phone stays), wherever it is offered. */
export function CompressIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" class="size-[14px] fill-none stroke-current">
      <path d="M4 12h16M12 3v5M9 6l3 3 3-3M12 21v-5M9 18l3-3 3 3" {...LINE} />
    </svg>
  );
}

export function LiveMicIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" class="size-[14px] fill-none stroke-current">
      <path
        d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"
        {...LINE}
      />
    </svg>
  );
}

export function BrowserControlIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" class="browser-tab-control-icon">
      <path d="M3 2.5 11.5 6 7.8 7.4 6.3 11.2z" fill="currentColor" />
      <circle cx="12" cy="12" r="1.6" fill="currentColor" />
    </svg>
  );
}

export function BrowserBackIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      class="browser-toolbar-icon fill-none stroke-current"
    >
      <path d="M12.5 4.5 7 10l5.5 5.5" {...LINE} />
    </svg>
  );
}

export function BrowserForwardIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      class="browser-toolbar-icon fill-none stroke-current"
    >
      <path d="M7.5 4.5 13 10l-5.5 5.5" {...LINE} />
    </svg>
  );
}

export function BrowserReloadIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      class="browser-toolbar-icon fill-none stroke-current"
    >
      <path d="M15.5 10a5.5 5.5 0 1 1-1.6-3.9M15.5 3.5v3.2h-3.2" {...LINE} />
    </svg>
  );
}

export function ThinkingIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16">
      <path d="M8 2a4 4 0 0 0-2.4 7.2c.5.4.8.9.8 1.5V11h3.2v-.3c0-.6.3-1.1.8-1.5A4 4 0 0 0 8 2z" />
      <path d="M6.4 12.6h3.2M7 14.2h2" />
    </svg>
  );
}

export function ChevronIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16">
      <path d="m4.5 6.5 3.5 3.5 3.5-3.5" />
    </svg>
  );
}
