import { InvalidArgumentError, type Command } from "commander";
import { api } from "./api";
import { canConfirm, confirm } from "./confirm";
import { parseDecimal, parseInteger } from "./numbers";
import { collect, fail, formatOpts, run } from "./run";

function parseMetadata(value: string): Record<string, unknown> {
  let metadata: unknown;
  try {
    metadata = JSON.parse(value);
  } catch {
    /* reported below */
  }
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    throw new InvalidArgumentError("Metadata must be a JSON object.");
  }
  return metadata as Record<string, unknown>;
}

const collectText = (value: string, previous?: string[]) =>
  collect(value, previous);

/** Hidden commands. See where cli.ts calls this for the reason. */
export function registerWatchlist(program: Command): void {
  const watchlist = program
    .command("watchlist")
    .description("Monitor VINs and get webhooks for recall and value changes");

  watchlist
    .command("register")
    .description("Add or update 1 to 25 monitored VINs")
    .requiredOption("--vin <vin>", "VIN to monitor (repeatable)", collectText)
    .requiredOption(
      "--event <event>",
      "recall_new | recall_remedy_available | value_shift (repeatable)",
      collectText,
    )
    .requiredOption("--webhook-url <url>", "HTTPS URL that receives the events")
    .option(
      "--metadata <json>",
      "JSON object to store with each VIN",
      parseMetadata,
    )
    .option(
      "--interval-days <days>",
      "Days between value checks, 1 to 30 (value_shift only)",
      parseInteger,
    )
    .option(
      "--threshold-percent <percent>",
      "Value change that sends an event, 0.01 to 100 (value_shift only)",
      parseDecimal,
    )
    .option(
      "--comparison-days <days>",
      "Days to compare the value over, 1 to 90 (value_shift only)",
      parseInteger,
    )
    .action(async (opts, cmd) => {
      const valueAlert = {
        interval_days: opts.intervalDays,
        threshold_percent: opts.thresholdPercent,
        comparison_days: opts.comparisonDays,
      };
      const hasValueAlert = Object.values(valueAlert).some(
        (value) => value !== undefined,
      );
      const { raw, table } = formatOpts(cmd);
      await run(
        (k) =>
          api.watchlistRegister(k, {
            vins: opts.vin,
            events: opts.event,
            webhook_url: opts.webhookUrl,
            metadata: opts.metadata,
            value_alert: hasValueAlert ? valueAlert : undefined,
          }),
        raw,
        table,
      );
    });

  watchlist
    .command("list")
    .alias("status")
    .description("List monitored VINs and their webhook health")
    .option("--limit <limit>", "Page size (default 100, max 250)")
    .option("--cursor <cursor>", "next_cursor from the previous page")
    .action(async (opts, cmd) => {
      const { raw, table } = formatOpts(cmd);
      await run((k) => api.watchlist(k, opts.limit, opts.cursor), raw, table);
    });

  watchlist
    .command("unregister")
    .description("Stop monitoring 1 to 25 VINs (asks for confirmation)")
    .requiredOption("--vin <vin>", "VIN to remove (repeatable)", collectText)
    .option("--yes", "Skip the confirmation, for scripts")
    .action(async (opts, cmd) => {
      const vins: string[] = opts.vin;
      if (!opts.yes) {
        if (!canConfirm()) {
          fail("Cannot ask for confirmation without a terminal. Pass --yes");
        }
        const ok = await confirm(`Stop monitoring ${vins.join(", ")}?`);
        if (!ok) fail("Canceled. Nothing was removed");
      }
      const { raw, table } = formatOpts(cmd);
      await run((k) => api.watchlistUnregister(k, vins), raw, table);
    });

  watchlist
    .command("dashboard")
    .description("Get a summary of the monitored VINs")
    .action(async (_opts, cmd) => {
      const { raw, table } = formatOpts(cmd);
      await run((k) => api.watchlistDashboard(k), raw, table);
    });

  watchlist
    .command("test")
    .description("Send a test event to the webhook of a monitored VIN")
    .requiredOption("--vin <vin>", "Vehicle Identification Number")
    .action(async (opts, cmd) => {
      const { raw, table } = formatOpts(cmd);
      await run((k) => api.watchlistTest(k, opts.vin), raw, table);
    });

  watchlist
    .command("events")
    .description("List events and their webhook delivery status")
    .option("--limit <limit>", "Page size (default 100, max 250)")
    .option("--cursor <cursor>", "next_cursor from the previous page")
    .action(async (opts, cmd) => {
      const { raw, table } = formatOpts(cmd);
      await run(
        (k) => api.watchlistEvents(k, opts.limit, opts.cursor),
        raw,
        table,
      );
    });
}
