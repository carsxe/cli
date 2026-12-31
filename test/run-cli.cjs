const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const path = require("node:path");

const cli = path.join(__dirname, "../dist/cli.js");
const preload = path.join(__dirname, "preload-fetch.cjs");

function runCli(...args) {
  return runCliWith({}, ...args);
}

/** `env` adds variables, `input` goes to stdin, and `preloads` are extra files to load first. */
function runCliWith({ env = {}, input, preloads = [] }, ...args) {
  const { CARSXE_ENABLE_WATCHLIST: _, ...inherited } = process.env;
  const result = spawnSync(
    process.execPath,
    [
      ...[preload, ...preloads].flatMap((file) => ["--require", file]),
      cli,
      ...args,
    ],
    {
      encoding: "utf8",
      env: { ...inherited, CARSXE_API_KEY: "test-key", ...env },
      input,
    },
  );
  if (result.error) throw result.error;
  const requests = result.stderr
    .split("\n")
    .filter((line) => line.startsWith("FETCH "))
    .map((line) => JSON.parse(line.slice("FETCH ".length)));
  return { ...result, requests };
}

function assertGet(args, endpoint, query = "", options = {}) {
  const result = runCliWith(options, ...args);
  assert.equal(result.status, 0, result.stderr);
  const url = `https://api.carsxe.com/v1/${endpoint}?key=test-key&source=cli`;
  assert.deepEqual(result.requests, [
    { method: "GET", url: query ? `${url}&${query}` : url },
  ]);
  return result.stdout;
}

function assertJson(method, args, endpoint, body, options = {}) {
  const result = runCliWith(options, ...args);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(result.requests, [
    {
      method,
      url: `https://api.carsxe.com/v1/${endpoint}?key=test-key&source=cli`,
      headers: { "Content-Type": "application/json" },
      body,
    },
  ]);
  return result.stdout;
}

module.exports = { runCli, runCliWith, assertGet, assertJson };
