import { is, ms } from "@priemskiyyy/noon";
import { CommandError } from "src/utils/internal/CommandError";

const toMoment = (text: string, now: number) => {
  if (is.duration(text)) {
    return now - ms(text);
  }

  const [, day] = /^([\d-]+)(?:T.+)?$/.exec(text) ?? [];

  // For JavaScript the 31st of February is a day in March.
  if (is.day(day)) {
    return Date.parse(text);
  }

  return Number.NaN;
};

/** `3d` ago, or a day like `2026-12-24`. */
export const readSince = (text: string, now: number) => {
  const moment = new Date(toMoment(text, now));

  if (Number.isNaN(moment.getTime()) || moment.getTime() > now) {
    throw new CommandError(`--since ${text} is no time that is over.`, {
      next: [
        "Say how long ago, like 3d or 12h, or from which day on, like 2026-12-24",
      ],
    });
  }

  return moment;
};
