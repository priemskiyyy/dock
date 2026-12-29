import { schema } from "@priemskiyyy/relay-postgres";
import { Client } from "pg";

const readServer = () => {
  const { DATABASE_URL: url } = process.env;

  if (url === undefined) {
    throw new Error(
      "The proofs need a PostgreSQL. `pnpm test:proofs` starts one, or set DATABASE_URL to yours. They make databases of their own there, named dock_test_..., and touch no other.",
    );
  }

  return url;
};

const ask = async (url: string, questions: string[]) => {
  const client = new Client({ connectionString: url });

  await client.connect();

  try {
    for (const question of questions) {
      await client.query(question);
    }
  } finally {
    await client.end();
  }
};

/** Makes an empty database with the table of Relay, and says where it is. */
export const createDatabase = async (name: string) => {
  const server = readServer();
  const database = `dock_test_${name}`;
  const url = new URL(server);

  url.pathname = `/${database}`;

  await ask(server, [
    `drop database if exists ${database} with (force)`,
    `create database ${database}`,
  ]);
  await ask(url.href, [schema]);

  return url.href;
};
