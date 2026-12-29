import { is, ms } from "@priemskiyyy/noon";
import type { Duration } from "@priemskiyyy/relay";
import { createConfigurationError } from "src/utils/internal/createConfigurationError";

/** A hundred years. Relay takes no longer one. */
const LONGEST = ms("36525d");

export const toMilliseconds = (duration: Duration) => {
  if (!is.duration(duration)) {
    throw createConfigurationError(
      `"${duration}" is not a duration. Write "10m", "6h" or "90d".`,
    );
  }

  const length = ms(duration);

  if (length > LONGEST) {
    throw createConfigurationError(
      `"${duration}" is longer than a hundred years.`,
    );
  }

  return length;
};
