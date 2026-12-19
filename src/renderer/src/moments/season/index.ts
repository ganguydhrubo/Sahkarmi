import { type JSX, lazy } from "solid-js";

export { dismissalKey, type SeasonPhase, seasonPhaseFor } from "./calendar";

export interface SeasonBannerProps {
  lang: string;
  dir: "ltr" | "rtl";
  now?: () => Date;
  visible: boolean;
  enabled?: boolean;
  reducedMotion?: boolean;
  lite?: boolean | "auto";
  picture?: JSX.Element;
  onClose?: () => void;
}

export const SeasonBanner = lazy(() => import("./SeasonBanner"));
