const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { api } = require("../dist/api.js");
const { runCli, assertGet, assertJson } = require("./run-cli.cjs");

const VIN = "3TMKB5FNXRM012539";

function assertRejected(args, message) {
  const result = runCli(...args);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, message);
  assert.deepEqual(result.requests, []);
}

test("tco maps --annual-miles and sends years only when set", () => {
  const args = ["tco", "--vin", VIN, "--zip", "02108", "--annual-miles", "0"];
  const query = `vin=${VIN}&zip=02108&annual_miles=0`;
  assertGet(args, "vehicle/tco", query);
  assertGet([...args, "--years", "3"], "vehicle/tco", `${query}&years=3`);
});

test("collateral-score sends numbers and keeps the ZIP as text", () => {
  const args = ["--vin", VIN, "--mileage", "42000", "--zip", "02108"];
  const body = { vin: VIN, mileage: 42000, zip: "02108" };
  const endpoint = "vehicle/collateral-score";
  assertJson("POST", ["collateral-score", ...args], endpoint, body);
  assertJson(
    "POST",
    ["collateral-score", ...args, "--loan-term-months", "48"],
    endpoint,
    { ...body, loan_term_months: 48 },
  );
});

test("collateral-score rejects a mileage that is not a whole number", () => {
  assertRejected(
    ["collateral-score", "--vin", VIN, "--mileage", "42k", "--zip", "02108"],
    /"42k" is not a whole number/,
  );
});

test("collateral-score-batch submit joins --vehicle and --file", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "carsxe-cli-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, "vehicles.json");
  const fromFile = { vin: "1HGCM82633A004352", mileage: 9, zip: "90210" };
  fs.writeFileSync(file, JSON.stringify([fromFile]));

  const submit = ["collateral-score-batch", "submit"];
  const endpoint = "vehicle/collateral-score/batch";
  assertJson("POST", [...submit, "--file", file], endpoint, {
    vehicles: [fromFile],
  });
  assertJson(
    "POST",
    [
      ...submit,
      "--vehicle",
      `${VIN},42000,02108`,
      "--vehicle",
      `${VIN},42000,02108,48`,
      "--file",
      file,
      "--webhook-url",
      "https://example.com/notify",
    ],
    endpoint,
    {
      vehicles: [
        { vin: VIN, mileage: 42000, zip: "02108" },
        { vin: VIN, mileage: 42000, zip: "02108", loan_term_months: 48 },
        fromFile,
      ],
      webhook_url: "https://example.com/notify",
    },
  );

  fs.writeFileSync(file, "{}");
  assertRejected([...submit, "--file", file], /must contain a JSON array/);
  assertRejected([...submit, "--file", `${file}.missing`], /Cannot read/);
});

test("collateral-score-batch submit rejects missing or malformed vehicles", () => {
  const submit = ["collateral-score-batch", "submit"];
  assertRejected(submit, /Provide at least one of --vehicle or --file/);
  assertRejected([...submit, "--vehicle", VIN], /Use vin,mileage,zip/);
  assertRejected([...submit, "--vehicle", `${VIN},,02108`], /Use vin,mileage/);
});

test("collateral-score-batch status sends batch_id", () => {
  assertGet(
    ["collateral-score-batch", "status", "--batch-id", "b1"],
    "vehicle/collateral-score/batch",
    "batch_id=b1",
  );
});

test("dimensions accepts a VIN, a plate, or a year, make, model and trim", () => {
  const cases = [
    [["--vin", VIN], `vin=${VIN}`],
    [["--plate", "7XER187", "--state", "CA"], "plate=7XER187&state=CA"],
    [
      [
        "--year",
        "2023",
        "--make",
        "Toyota",
        "--model",
        "Camry",
        "--trim",
        "LE",
      ],
      "year=2023&make=Toyota&model=Camry&trim=LE",
    ],
  ];
  for (const [args, query] of cases) {
    assertGet(["dimensions", ...args], "vehicle/dimensions", query);
  }
});

test("dimensions rejects missing, partial or mixed input before fetch", () => {
  const cases = [
    [],
    ["--plate", "7XER187"],
    ["--year", "2023", "--make", "Toyota", "--model", "Camry"],
    ["--vin", VIN, "--state", "CA"],
  ];
  for (const args of cases) {
    assertRejected(["dimensions", ...args], /Provide exactly one of --vin/);
  }
});

test("dimensions prints the trims to retry with", async (t) => {
  t.mock.method(global, "fetch", async () =>
    Response.json(
      {
        success: false,
        message: "Many trims",
        trim_options: ["LE 4dr", "XLE"],
      },
      { status: 409, statusText: "Conflict" },
    ),
  );
  await assert.rejects(
    api.dimensions("test-key", { trim: "L" }),
    /HTTP 409 Conflict — Many trims\nTrim options:\n {2}LE 4dr\n {2}XLE$/,
  );
});

test("classify sends the image as upload_url", () => {
  const url = "https://example.com/plate.jpg";
  assertJson("POST", ["classify", "--image", url], "vehicle/classify", {
    upload_url: url,
  });
});

test("recalls-campaigns looks up one code, with or without `lookup`", () => {
  const args = ["--make", "Land Rover", "--code", "37M2"];
  const query = "make=Land+Rover&code=37M2";
  assertGet(["recalls-campaigns", ...args], "recalls-campaigns", query);
  assertGet(
    ["recalls-campaigns", "lookup", ...args],
    "recalls-campaigns",
    query,
  );
  assertRejected(["recalls-campaigns", "--make", "Audi"], /--code <code>/);
});

test("recalls-campaigns bulk keeps repeated codes in order", () => {
  const bulk = ["recalls-campaigns", "bulk", "--make", "volkswagen"];
  assertJson(
    "POST",
    [...bulk, "--code", "24TT", "--code", "37M2", "--code", "24TT"],
    "recalls-campaigns/bulk",
    { make: "volkswagen", codes: ["24TT", "37M2", "24TT"] },
  );
  assertRejected(bulk, /required option '--code <code>' not specified/);
});

test("the new commands support --raw and --table", () => {
  const args = ["dimensions", "--vin", VIN];
  const endpoint = "vehicle/dimensions";
  const query = `vin=${VIN}`;
  assert.equal(
    assertGet([...args, "--raw"], endpoint, query),
    '{"success":true}\n',
  );
  const bulk = ["recalls-campaigns", "bulk", "--make", "vw", "--code", "a"];
  assert.match(
    assertJson("POST", [...bulk, "--table"], "recalls-campaigns/bulk", {
      make: "vw",
      codes: ["a"],
    }),
    /Field.*Value/,
  );
});

function helpText(...args) {
  const help = runCli(...args, "--help");
  assert.equal(help.status, 0, help.stderr);
  return help.stdout.replace(/\s+/g, " ");
}

test("--help shows the credit cost only where it is fixed", () => {
  const help = helpText();
  const costs = {
    tco: "(25 credits)",
    classify: "(9 credits)",
    dimensions: "(2 credits for a VIN, 7 for a plate)",
    "recalls-campaigns": "(5 credits per matched code)",
  };
  for (const [command, cost] of Object.entries(costs)) {
    assert.ok(helpText(command).includes(cost), command);
    assert.ok(help.includes(cost), command);
  }
  assert.equal(help.match(/credits/g).length, Object.keys(costs).length);
  assert.ok(helpText("recalls-campaigns", "lookup").includes("5 credits"));
  assert.ok(
    helpText("recalls-campaigns", "bulk").includes(
      "5 credits per matched code",
    ),
  );
  for (const args of [
    ["collateral-score"],
    ["collateral-score-batch"],
    ["collateral-score-batch", "submit"],
    ["collateral-score-batch", "status"],
  ]) {
    assert.doesNotMatch(helpText(...args), /credit/i);
  }
});
