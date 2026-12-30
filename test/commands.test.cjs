const assert = require("node:assert/strict");
const test = require("node:test");
const { api } = require("../dist/api.js");
const { runCli, assertGet } = require("./run-cli.cjs");

test("the CLI reports its package version", () => {
  const result = runCli("--version");
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout.trim(), require("../package.json").version);
});

test("help includes the commands shipped in 1.2.0", () => {
  const help = runCli("--help");
  assert.equal(help.status, 0, help.stderr);
  const commands = ["recalls-ymm", "recalls-batch", "ymm-options", "ownership"];
  for (const command of commands) {
    assert.match(help.stdout, new RegExp(`^  ${command}\\s`, "m"));
  }
});

test("recalls-ymm encodes the year, make and model", () => {
  const stdout = assertGet(
    [
      "recalls-ymm",
      "--year",
      "2023",
      "--make",
      "Land Rover",
      "--model",
      "Defender",
    ],
    "recalls-ymm",
    "year=2023&make=Land+Rover&model=Defender",
  );
  assert.deepEqual(JSON.parse(stdout), { success: true });
});

function assertSubmit(args, body) {
  const result = runCli("recalls-batch", "submit", ...args);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(result.requests, [
    {
      method: "POST",
      url: "https://api.carsxe.com/v1/recalls-batch/submit?key=test-key&source=cli",
      headers: { "Content-Type": "application/json" },
      body,
    },
  ]);
}

test("recalls-batch submit omits vins for inline CSV alone", () => {
  const csv = "vin\n1HGCM82633A004352\n";
  assertSubmit(["--csv", csv], { csv });
});

test("recalls-batch submit preserves repeated VINs and maps both URL flags", () => {
  const vins = ["1HGCM82633A004352", "WA13ABGE4NB028025"];
  const csvUrl = "https://example.com/vins.csv";
  const webhookUrl = "https://example.com/notify";
  assertSubmit(
    [
      "--vin",
      vins[0],
      "--vin",
      vins[1],
      "--csv-url",
      csvUrl,
      "--webhook-url",
      webhookUrl,
    ],
    { vins, csvUrl, webhookUrl },
  );
});

test("recalls-batch submit rejects missing VIN input before fetch", () => {
  const result = runCli("recalls-batch", "submit");
  assert.notEqual(result.status, 0);
  assert.match(
    result.stderr,
    /Provide at least one of --vin, --csv, or --csv-url/,
  );
  assert.deepEqual(result.requests, []);
});

for (const action of ["status", "results", "download"]) {
  test(`recalls-batch ${action} sends batchId and prints the response`, () => {
    const stdout = assertGet(
      ["recalls-batch", action, "--batch-id", "brb_123"],
      `recalls-batch/${action}`,
      "batchId=brb_123",
    );
    if (action === "download") {
      assert.equal(stdout, "vin,recalls\n1HGCM82633A004352,2\n");
    } else {
      assert.deepEqual(JSON.parse(stdout), { success: true });
    }
  });
}

test("JSON and CSV requests both report the API error message", async (t) => {
  t.mock.method(global, "fetch", async () =>
    Response.json(
      { message: "Unknown batch" },
      { status: 404, statusText: "Not Found" },
    ),
  );
  const error = /HTTP 404 Not Found — Unknown batch/;
  await assert.rejects(api.recallsBatchResults("test-key", "missing"), error);
  await assert.rejects(api.recallsBatchDownload("test-key", "missing"), error);
});

test("ymm-options omits absent filters and encodes supplied filters", () => {
  assertGet(["ymm-options"], "ymm-options");
  assertGet(
    [
      "ymm-options",
      "--dimension",
      "variants",
      "--year",
      "2024",
      "--make",
      "Toyota",
      "--model",
      "Camry",
      "--trim",
      "XSE V6",
    ],
    "ymm-options",
    "dimension=variants&year=2024&make=Toyota&model=Camry&trim=XSE+V6",
  );
});

test("ownership vin sends vin and include", () => {
  assertGet(
    [
      "ownership",
      "vin",
      "--vin",
      "1HGCM82633A004352",
      "--include",
      "emails,phones",
    ],
    "ownership/vin",
    "vin=1HGCM82633A004352&include=emails%2Cphones",
  );
});

test("ownership person maps first_name and last_name", () => {
  assertGet(
    [
      "ownership",
      "person",
      "--first-name",
      "Alex",
      "--last-name",
      "Sample",
      "--address",
      "123 Main St",
      "--zip",
      "02108-1234",
      "--include",
      "phones",
    ],
    "ownership/person",
    "first_name=Alex&last_name=Sample&address=123+Main+St&zip=02108-1234&include=phones",
  );
});

test("ownership address sends the variant and omits an unset include", () => {
  assertGet(
    [
      "ownership",
      "address",
      "--address",
      "123 Main St",
      "--zip",
      "02108",
      "--variant",
      "compliance",
    ],
    "ownership/address",
    "address=123+Main+St&zip=02108&variant=compliance",
  );
});

test("ownership zip maps min_age and max_age with the other filters", () => {
  assertGet(
    [
      "ownership",
      "zip",
      "--zip",
      "02108",
      "--gender",
      "F",
      "--min-age",
      "25",
      "--max-age",
      "54",
      "--income",
      "K",
      "--page",
      "2",
      "--limit",
      "10",
      "--include",
      "emails",
      "--variant",
      "vehicle_history",
    ],
    "ownership/zip",
    "zip=02108&gender=F&min_age=25&max_age=54&income=K&page=2&limit=10&include=emails&variant=vehicle_history",
  );
});
