/** The command cannot do what was asked. The message says why, and `next` what to do now. */
export class CommandError extends Error {
  override name = "CommandError";
  next: string[];

  constructor(
    message: string,
    { next = [], cause }: { next?: string[]; cause?: unknown } = {},
  ) {
    super(message, { cause });
    this.next = next;
  }
}
