const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const path = require("node:path");
const test = require("node:test");
const { api } = require("../dist/api.js");
const { parseRecallCountry } = require("../dist/recallCountry.js");

const cli = path.join(__dirname, "../dist/cli.js");
const preload = path.join(__dirname, "preload-fetch.cjs");
const US_VIN = "1HGCM82633A004352";
const CA_VIN = "WA13ABGE4NB028025";

test("parseRecallCountry accepts us, ca, mx, and auto, ignoring case", () => {
  assert.equal(parseRecallCountry("us"), "us");
  assert.equal(parseRecallCountry("CA"), "ca");
  assert.equal(parseRecallCountry(" mx "), "mx");
  assert.equal(parseRecallCountry("Auto"), "auto");
});

test("parseRecallCountry rejects anything else", () => {
  assert.throws(
    () => parseRecallCountry("uk"),
    /Invalid country "uk"\. Use us, ca, mx, or auto\./,
  );
  assert.throws(() => parseRecallCountry(""), /Invalid country ""/);
});

test("recalls sends country only when it is set", async () => {
  const original = global.fetch;
  /** @type {string[]} */
  const urls = [];
  global.fetch = async (url) => {
    urls.push(String(url));
    return {
      ok: true,
      status: 200,
      statusText: "OK",
      json: async () => ({ success: true }),
    };
  };
  try {
    await api.recalls("test-key", US_VIN, "ca");
    await api.recalls("test-key", US_VIN);
    await api.recalls("test-key", CA_VIN, "auto");
  } finally {
    global.fetch = original;
  }
  assert.match(urls[0], /\/v1\/recalls\?/);
  assert.match(urls[0], /[?&]country=ca(?:&|$)/);
  assert.doesNotMatch(urls[1], /[?&]country=/);
  assert.match(urls[2], /[?&]country=auto(?:&|$)/);
});

function runRecalls(args) {
  return spawnSync(
    process.execPath,
    ["--require", preload, cli, "recalls", ...args],
    {
      encoding: "utf8",
      env: { ...process.env, CARSXE_API_KEY: "test-key" },
    },
  );
}

test("recalls --help documents --country", () => {
  const help = spawnSync(process.execPath, [cli, "recalls", "--help"], {
    encoding: "utf8",
  });
  assert.equal(help.status, 0);
  assert.match(help.stdout, /--country <country>/);
  assert.match(help.stdout, /us, ca, mx, or auto/);
});

test("recalls --country rejects an unknown market before calling the API", () => {
  const result = runRecalls(["--vin", US_VIN, "--country", "uk"]);
  assert.notEqual(result.status, 0);
  assert.match(
    `${result.stderr}\n${result.stdout}`,
    /Invalid country "uk"\. Use us, ca, mx, or auto\./,
  );
  assert.doesNotMatch(`${result.stderr}\n${result.stdout}`, /FETCH /);
});

test("recalls --country CA is sent as country=ca", () => {
  const result = runRecalls(["--vin", CA_VIN, "--country", "CA"]);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stderr, /\/v1\/recalls\?/);
  assert.match(result.stderr, /[?&]country=ca(?:&|\n)/);
  assert.match(result.stderr, new RegExp(`vin=${CA_VIN}`));
});

test("recalls omits country when the flag is left off", () => {
  const result = runRecalls(["--vin", US_VIN]);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stderr, /\/v1\/recalls\?/);
  assert.doesNotMatch(result.stderr, /country=/);
});
