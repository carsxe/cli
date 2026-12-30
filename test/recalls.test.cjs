const assert = require("node:assert/strict");
const test = require("node:test");
const { api } = require("../dist/api.js");
const { parseRecallCountry } = require("../dist/recallCountry.js");
const { runCli, assertGet } = require("./run-cli.cjs");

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

test("recalls --help documents --country", () => {
  const help = runCli("recalls", "--help");
  assert.equal(help.status, 0);
  assert.match(help.stdout, /--country <country>/);
  assert.match(help.stdout, /us, ca, mx, or auto/);
});

test("recalls --country rejects an unknown market before calling the API", () => {
  const result = runCli("recalls", "--vin", US_VIN, "--country", "uk");
  assert.notEqual(result.status, 0);
  assert.match(
    `${result.stderr}\n${result.stdout}`,
    /Invalid country "uk"\. Use us, ca, mx, or auto\./,
  );
  assert.deepEqual(result.requests, []);
});

test("recalls --country CA is sent as country=ca", () => {
  assertGet(
    ["recalls", "--vin", CA_VIN, "--country", "CA"],
    "recalls",
    `vin=${CA_VIN}&country=ca`,
  );
});

test("recalls omits country when the flag is left off", () => {
  assertGet(["recalls", "--vin", US_VIN], "recalls", `vin=${US_VIN}`);
});
