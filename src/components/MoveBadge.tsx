import { MOVE_CLASS_META, type MoveClass } from "../lib/review";
import "../review.css";

/** Grade badge shared by the review sheet, the move grid and the popup. */
export default function MoveBadge({
  moveClass,
  small,
}: {
  moveClass: MoveClass;
  small?: boolean;
}) {
  return (
    <span
      className={`grev-badge grev-badge--${moveClass}${
        small ? " grev-badge--sm" : ""
      }`}
      aria-hidden="true"
    >
      {MOVE_CLASS_META[moveClass].mark}
    </span>
  );
}
