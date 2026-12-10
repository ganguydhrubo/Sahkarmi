/**
 * Window event the app sends to bring an older message into the rendered window.
 * Kept in its own module so App.tsx can send it without loading the whole chat view at start.
 */
export const REVEAL_MESSAGE_EVENT = "sahkarmi:reveal-message";
