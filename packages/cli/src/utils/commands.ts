import { again } from "src/commands/again";
import { check } from "src/commands/check";
import { learn } from "src/commands/learn";
import { send } from "src/commands/send";
import { storm } from "src/commands/storm";
import type { Command } from "src/types/internal/Command";

/** Every command, by the word behind `dock`. */
export const commands = new Map<string, Command>(
  Object.entries({ send, storm, learn, check, again }),
);
