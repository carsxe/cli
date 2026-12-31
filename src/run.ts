import type { Command } from "commander";
import { getSavedKey } from "./config";
import { renderTable } from "./table";

function resolveKey(): string {
  // Priority: CARSXE_API_KEY env var > ~/.carsxe/config.json
  const key = process.env.CARSXE_API_KEY ?? getSavedKey();
  if (!key) {
    console.error(
      "Error: No API key found.\n" +
        "  Run:  carsxe config set-key <your-api-key>\n" +
        "  Or:   export CARSXE_API_KEY=<your-api-key>",
    );
    process.exit(1);
  }
  return key;
}

function output(data: unknown, raw: boolean, table: boolean): void {
  if (table) {
    console.log(renderTable(data));
  } else {
    console.log(raw ? JSON.stringify(data) : JSON.stringify(data, null, 2));
  }
}

export async function run(
  fn: (key: string) => Promise<unknown>,
  raw: boolean,
  table: boolean,
): Promise<void> {
  try {
    const result = await fn(resolveKey());
    output(result, raw, table);
    const r = result as { success?: boolean };
    if (r?.success === false) process.exit(1);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`Error: ${msg}`);
    process.exit(1);
  }
}

export function formatOpts(cmd: Command): { raw: boolean; table: boolean } {
  const opts = cmd.optsWithGlobals() as { raw?: boolean; table?: boolean };
  return { raw: Boolean(opts.raw), table: Boolean(opts.table) };
}

/** Collects a repeatable option. */
export function collect<T>(value: T, previous: T[] = []): T[] {
  return previous.concat(value);
}

export function fail(message: string): never {
  console.error(`Error: ${message}`);
  process.exit(1);
}

export async function runText(
  fn: (key: string) => Promise<string>,
): Promise<void> {
  try {
    const result = await fn(resolveKey());
    process.stdout.write(result);
    if (!result.endsWith("\n")) process.stdout.write("\n");
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`Error: ${msg}`);
    process.exit(1);
  }
}
