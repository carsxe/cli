const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const path = require("node:path");

const cli = path.join(__dirname, "../dist/cli.js");
const preload = path.join(__dirname, "preload-fetch.cjs");

function runCli(...args) {
  const result = spawnSync(
    process.execPath,
    ["--require", preload, cli, ...args],
    {
      encoding: "utf8",
      env: { ...process.env, CARSXE_API_KEY: "test-key" },
    },
  );
  if (result.error) throw result.error;
  const requests = result.stderr
    .split("\n")
    .filter((line) => line.startsWith("FETCH "))
    .map((line) => JSON.parse(line.slice("FETCH ".length)));
  return { ...result, requests };
}

function assertGet(args, endpoint, query = "") {
  const result = runCli(...args);
  assert.equal(result.status, 0, result.stderr);
  const url = `https://api.carsxe.com/v1/${endpoint}?key=test-key&source=cli`;
  assert.deepEqual(result.requests, [
    { method: "GET", url: query ? `${url}&${query}` : url },
  ]);
  return result.stdout;
}

module.exports = { runCli, assertGet };
