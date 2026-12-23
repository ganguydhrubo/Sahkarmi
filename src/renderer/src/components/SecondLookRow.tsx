import { language } from "../preferences";
import { SECOND_LOOK } from "./second-look-words";

/** The owner's money limit for a second coworker's look; empty or 0 is off. */
export function SecondLookRow(props: { above: number; onSave: (above: number) => void }) {
  const words = () => SECOND_LOOK[language()] ?? SECOND_LOOK.en;
  return (
    <label class="engine-setting">
      <span>{words()[0]}</span>
      <input
        type="number"
        min={0}
        step={100}
        value={props.above}
        onChange={(event) => {
          const value = Number(event.currentTarget.value);
          if (Number.isFinite(value) && value >= 0) props.onSave(value);
        }}
      />
      <small class="settings-meta">{words()[1]}</small>
    </label>
  );
}
