import type { CollateralVehicle } from "./collateralVehicles";
import type {
  APITypes,
  DimensionsInput,
  WatchlistRegisterInput,
} from "./types";

const BASE_URL = "https://api.carsxe.com";
const SOURCE = "cli";
const TIMEOUT_MS = 30_000;
// For slow calls. The API can finish and bill them after a client gives up.
const LONG_TIMEOUT_MS = 130_000;

type Params = Record<string, string | undefined>;

function buildUrl(
  endpoint: string,
  apiKey: string,
  params: Params = {},
): string {
  const url = new URL(`${BASE_URL}/${endpoint}`);
  url.searchParams.set("key", apiKey);
  url.searchParams.set("source", SOURCE);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined) url.searchParams.set(k, v);
  }
  return url.toString();
}

async function throwWithBody(res: Response): Promise<never> {
  let detail = "";
  try {
    const body = (await res.json()) as {
      message?: string;
      trim_options?: string[];
    };
    if (body?.message) detail = ` — ${body.message}`;
    // `dimensions` lists the exact trims to retry with.
    if (body?.trim_options?.length) {
      detail += `\nTrim options:\n  ${body.trim_options.join("\n  ")}`;
    }
  } catch {
    /* response body is not JSON */
  }
  throw new Error(`HTTP ${res.status} ${res.statusText}${detail}`);
}

async function getResponse(
  apiKey: string,
  endpoint: string,
  params: Params,
  timeoutMs = TIMEOUT_MS,
): Promise<Response> {
  const url = buildUrl(endpoint, apiKey, params);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) return throwWithBody(res);
  return res;
}

async function doGet(
  apiKey: string,
  endpoint: string,
  params: Params = {},
  timeoutMs?: number,
): Promise<unknown> {
  const res = await getResponse(apiKey, endpoint, params, timeoutMs);
  return res.json();
}

async function sendJson(
  method: "POST" | "DELETE",
  apiKey: string,
  endpoint: string,
  body: Record<string, unknown>,
  timeoutMs = TIMEOUT_MS,
): Promise<unknown> {
  const url = buildUrl(endpoint, apiKey);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) return throwWithBody(res);
  return res.json();
}

function doPost(
  apiKey: string,
  endpoint: string,
  body: Record<string, unknown>,
  timeoutMs?: number,
): Promise<unknown> {
  return sendJson("POST", apiKey, endpoint, body, timeoutMs);
}

function doDelete(
  apiKey: string,
  endpoint: string,
  body: Record<string, unknown>,
): Promise<unknown> {
  return sendJson("DELETE", apiKey, endpoint, body);
}

export const api: APITypes = {
  specs(
    key: string,
    vin: string,
    deepdata?: string,
    disableIntVINDecoding?: string,
  ) {
    return doGet(key, "specs", { vin, deepdata, disableIntVINDecoding });
  },
  marketValue(
    key: string,
    vin: string,
    mileage?: string,
    state?: string,
    condition?: string,
    country?: string,
  ) {
    return doGet(key, "v2/marketvalue", {
      vin,
      mileage,
      state,
      condition,
      country,
    });
  },
  history(key: string, vin: string) {
    return doGet(key, "history", { vin });
  },
  recalls(key: string, vin: string, country?: string) {
    return doGet(key, "v1/recalls", { vin, country });
  },
  internationalVin(key: string, vin: string) {
    return doGet(key, "v1/international-vin-decoder", { vin });
  },
  plateDecoder(
    key: string,
    plate: string,
    country: string,
    state?: string,
    district?: string,
  ) {
    return doGet(key, "v2/platedecoder", { plate, country, state, district });
  },
  lienTheft(key: string, vin: string) {
    return doGet(key, "v1/lien-theft", { vin });
  },
  plateImage(key: string, imageUrl: string) {
    return doPost(key, "platerecognition", { image: imageUrl });
  },
  vinOcr(key: string, imageUrl: string) {
    return doPost(key, "v1/vinocr", { image: imageUrl });
  },
  ymm(key: string, year: string, make: string, model: string, trim?: string) {
    return doGet(key, "v1/ymm", { year, make, model, trim });
  },
  recallsYmm(key: string, year: string, make: string, model: string) {
    return doGet(key, "v1/recalls-ymm", { year, make, model });
  },
  recallsBatchSubmit(
    key: string,
    body: {
      vins?: string[];
      csv?: string;
      csvUrl?: string;
      webhookUrl?: string;
    },
  ) {
    const payload: Record<string, unknown> = {};
    if (body.vins !== undefined) payload.vins = body.vins;
    if (body.csv !== undefined) payload.csv = body.csv;
    if (body.csvUrl !== undefined) payload.csvUrl = body.csvUrl;
    if (body.webhookUrl !== undefined) payload.webhookUrl = body.webhookUrl;
    return doPost(key, "v1/recalls-batch/submit", payload);
  },
  recallsBatchStatus(key: string, batchId: string) {
    return doGet(key, "v1/recalls-batch/status", { batchId });
  },
  recallsBatchResults(key: string, batchId: string) {
    return doGet(key, "v1/recalls-batch/results", { batchId });
  },
  async recallsBatchDownload(key: string, batchId: string) {
    const res = await getResponse(key, "v1/recalls-batch/download", {
      batchId,
    });
    return res.text();
  },
  recallsCampaigns(key: string, make: string, code: string) {
    return doGet(key, "v1/recalls-campaigns", { make, code }, LONG_TIMEOUT_MS);
  },
  recallsCampaignsBulk(key: string, make: string, codes: string[]) {
    return doPost(
      key,
      "v1/recalls-campaigns/bulk",
      { make, codes },
      LONG_TIMEOUT_MS,
    );
  },
  dimensions(key: string, vehicle: DimensionsInput) {
    return doGet(key, "v1/vehicle/dimensions", vehicle, LONG_TIMEOUT_MS);
  },
  classify(key: string, imageUrl: string) {
    return doPost(
      key,
      "v1/vehicle/classify",
      { upload_url: imageUrl },
      LONG_TIMEOUT_MS,
    );
  },
  tco(
    key: string,
    vin: string,
    zip: string,
    annualMiles: string,
    years?: string,
  ) {
    return doGet(
      key,
      "v1/vehicle/tco",
      { vin, zip, annual_miles: annualMiles, years },
      LONG_TIMEOUT_MS,
    );
  },
  collateralScore(key: string, vehicle: CollateralVehicle) {
    return doPost(key, "v1/vehicle/collateral-score", vehicle, LONG_TIMEOUT_MS);
  },
  collateralScoreBatchSubmit(
    key: string,
    vehicles: unknown[],
    webhookUrl?: string,
  ) {
    return doPost(
      key,
      "v1/vehicle/collateral-score/batch",
      { vehicles, webhook_url: webhookUrl },
      LONG_TIMEOUT_MS,
    );
  },
  collateralScoreBatchStatus(key: string, batchId: string) {
    return doGet(key, "v1/vehicle/collateral-score/batch", {
      batch_id: batchId,
    });
  },
  watchlist(key: string, limit?: string, cursor?: string) {
    return doGet(key, "v1/watchlist", { limit, cursor });
  },
  watchlistRegister(key: string, body: WatchlistRegisterInput) {
    return doPost(key, "v1/watchlist/register", body, LONG_TIMEOUT_MS);
  },
  watchlistUnregister(key: string, vins: string[]) {
    return doDelete(key, "v1/watchlist/unregister", { vins });
  },
  watchlistDashboard(key: string) {
    return doGet(key, "v1/watchlist/dashboard");
  },
  watchlistTest(key: string, vin: string) {
    return doPost(key, "v1/watchlist/test", { vin });
  },
  watchlistEvents(key: string, limit?: string, cursor?: string) {
    return doGet(key, "v1/watchlist/events", { limit, cursor });
  },
  ymmOptions(
    key: string,
    dimension?: string,
    year?: string,
    make?: string,
    model?: string,
    trim?: string,
  ) {
    return doGet(key, "v1/ymm-options", { dimension, year, make, model, trim });
  },
  ownershipVin(key: string, vin: string, include?: string) {
    return doGet(key, "v1/ownership/vin", { vin, include });
  },
  ownershipPerson(
    key: string,
    firstName: string,
    lastName: string,
    address: string,
    zip: string,
    include?: string,
  ) {
    return doGet(key, "v1/ownership/person", {
      first_name: firstName,
      last_name: lastName,
      address,
      zip,
      include,
    });
  },
  ownershipAddress(
    key: string,
    address: string,
    zip: string,
    include?: string,
    variant?: string,
  ) {
    return doGet(key, "v1/ownership/address", {
      address,
      zip,
      include,
      variant,
    });
  },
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
  ) {
    return doGet(key, "v1/ownership/zip", {
      zip,
      gender,
      min_age: minAge,
      max_age: maxAge,
      income,
      page,
      limit,
      include,
      variant,
    });
  },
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
  ) {
    return doGet(key, "images", {
      make,
      model,
      year,
      trim,
      color,
      angle,
      photoType,
      size,
    });
  },
  obd(key: string, code: string) {
    return doGet(key, "obdcodesdecoder", { code });
  },
};
