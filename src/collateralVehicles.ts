import * as fs from "fs";
import { InvalidArgumentError } from "commander";
import { parseInteger } from "./numbers";

export type CollateralVehicle = {
  vin: string;
  mileage: number;
  zip: string;
  loan_term_months?: number;
};

/** Parses `--vehicle vin,mileage,zip[,loan-term-months]`. */
export function parseVehicle(value: string): CollateralVehicle {
  const parts = value.split(",").map((part) => part.trim());
  if (parts.length < 3 || parts.length > 4 || parts.some((part) => !part)) {
    throw new InvalidArgumentError(
      "Use vin,mileage,zip or vin,mileage,zip,loan-term-months.",
    );
  }
  const [vin, mileage, zip, months] = parts;
  const vehicle: CollateralVehicle = {
    vin,
    mileage: parseInteger(mileage),
    zip,
  };
  if (months !== undefined) vehicle.loan_term_months = parseInteger(months);
  return vehicle;
}

/** The API checks each vehicle and names the first bad one by its index. */
export function readVehiclesFile(path: string): unknown[] {
  let vehicles: unknown;
  try {
    vehicles = JSON.parse(fs.readFileSync(path, "utf8"));
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Cannot read vehicles from ${path}: ${msg}`);
  }
  if (!Array.isArray(vehicles)) {
    throw new Error(`${path} must contain a JSON array of vehicles`);
  }
  return vehicles;
}
