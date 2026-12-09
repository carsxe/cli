import { InvalidArgumentError } from "commander";

export const RECALL_COUNTRIES = ["us", "ca", "mx", "auto"] as const;

export type RecallCountry = (typeof RECALL_COUNTRIES)[number];

/** Client-side check for `carsxe recalls --country`. The API still rejects a disabled market. */
export function parseRecallCountry(value: string): RecallCountry {
  const country = value.trim().toLowerCase();
  if (
    country === "us" ||
    country === "ca" ||
    country === "mx" ||
    country === "auto"
  ) {
    return country;
  }
  throw new InvalidArgumentError(
    `Invalid country "${value}". Use us, ca, mx, or auto.`,
  );
}
