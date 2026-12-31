import { InvalidArgumentError } from "commander";

/** For JSON bodies, where the API only accepts numbers. It still checks the range. */
export function parseInteger(value: string): number {
  if (!/^\d+$/.test(value.trim())) {
    throw new InvalidArgumentError(`"${value}" is not a whole number.`);
  }
  return Number(value);
}

export function parseDecimal(value: string): number {
  if (!/^(\d+\.?\d*|\.\d+)$/.test(value.trim())) {
    throw new InvalidArgumentError(`"${value}" is not a number.`);
  }
  return Number(value);
}
