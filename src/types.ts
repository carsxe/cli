import type { CollateralVehicle } from "./collateralVehicles";

/** Exactly one of vin; plate + state (US); or year + make + model + trim. */
export type DimensionsInput = {
  vin?: string;
  plate?: string;
  state?: string;
  year?: string;
  make?: string;
  model?: string;
  trim?: string;
};

export type WatchlistRegisterInput = {
  vins: string[];
  events: string[];
  webhook_url: string;
  metadata?: Record<string, unknown>;
  value_alert?: {
    interval_days?: number;
    threshold_percent?: number;
    comparison_days?: number;
  };
};

export type APITypes = {
  specs(
    key: string,
    vin: string,
    deepdata?: string,
    disableIntVINDecoding?: string,
  ): Promise<unknown>;
  marketValue(
    key: string,
    vin: string,
    mileage?: string,
    state?: string,
    condition?: string,
    country?: string,
  ): Promise<unknown>;
  history(key: string, vin: string): Promise<unknown>;
  recalls(key: string, vin: string, country?: string): Promise<unknown>;
  internationalVin(key: string, vin: string): Promise<unknown>;
  plateDecoder(
    key: string,
    plate: string,
    country: string,
    state?: string,
    district?: string,
  ): Promise<unknown>;
  lienTheft(key: string, vin: string): Promise<unknown>;
  plateImage(key: string, imageUrl: string): Promise<unknown>;
  vinOcr(key: string, imageUrl: string): Promise<unknown>;
  ymm(
    key: string,
    year: string,
    make: string,
    model: string,
    trim?: string,
  ): Promise<unknown>;
  recallsYmm(
    key: string,
    year: string,
    make: string,
    model: string,
  ): Promise<unknown>;
  recallsBatchSubmit(
    key: string,
    body: {
      vins?: string[];
      csv?: string;
      csvUrl?: string;
      webhookUrl?: string;
    },
  ): Promise<unknown>;
  recallsBatchStatus(key: string, batchId: string): Promise<unknown>;
  recallsBatchResults(key: string, batchId: string): Promise<unknown>;
  recallsBatchDownload(key: string, batchId: string): Promise<string>;
  recallsCampaigns(key: string, make: string, code: string): Promise<unknown>;
  recallsCampaignsBulk(
    key: string,
    make: string,
    codes: string[],
  ): Promise<unknown>;
  dimensions(key: string, vehicle: DimensionsInput): Promise<unknown>;
  classify(key: string, imageUrl: string): Promise<unknown>;
  tco(
    key: string,
    vin: string,
    zip: string,
    annualMiles: string,
    years?: string,
  ): Promise<unknown>;
  collateralScore(key: string, vehicle: CollateralVehicle): Promise<unknown>;
  collateralScoreBatchSubmit(
    key: string,
    vehicles: unknown[],
    webhookUrl?: string,
  ): Promise<unknown>;
  collateralScoreBatchStatus(key: string, batchId: string): Promise<unknown>;
  watchlist(key: string, limit?: string, cursor?: string): Promise<unknown>;
  watchlistRegister(
    key: string,
    body: WatchlistRegisterInput,
  ): Promise<unknown>;
  watchlistUnregister(key: string, vins: string[]): Promise<unknown>;
  watchlistDashboard(key: string): Promise<unknown>;
  watchlistTest(key: string, vin: string): Promise<unknown>;
  watchlistEvents(
    key: string,
    limit?: string,
    cursor?: string,
  ): Promise<unknown>;
  ymmOptions(
    key: string,
    dimension?: string,
    year?: string,
    make?: string,
    model?: string,
    trim?: string,
  ): Promise<unknown>;
  ownershipVin(key: string, vin: string, include?: string): Promise<unknown>;
  ownershipPerson(
    key: string,
    firstName: string,
    lastName: string,
    address: string,
    zip: string,
    include?: string,
  ): Promise<unknown>;
  ownershipAddress(
    key: string,
    address: string,
    zip: string,
    include?: string,
    variant?: string,
  ): Promise<unknown>;
  ownershipZip(
    key: string,
    zip: string,
    gender?: string,
    minAge?: string,
    maxAge?: string,
    income?: string,
    page?: string,
    limit?: string,
    include?: string,
    variant?: string,
  ): Promise<unknown>;
  images(
    key: string,
    make: string,
    model: string,
    year?: string,
    trim?: string,
    color?: string,
    angle?: string,
    photoType?: string,
    size?: string,
  ): Promise<unknown>;
  obd(key: string, code: string): Promise<unknown>;
};
