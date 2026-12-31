const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const { runCli, runCliWith, assertGet, assertJson } = require("./run-cli.cjs");

const VINS = ["1HGCV1F34LA000001", "3TMKB5FNXRM012539"];
const enabled = { env: { CARSXE_ENABLE_WATCHLIST: "1" } };
const terminal = {
  ...enabled,
  preloads: [path.join(__dirname, "preload-tty.cjs")],
};
const unregister = [
  "watchlist",
  "unregister",
  ...VINS.flatMap((vin) => ["--vin", vin]),
];

test("watchlist is hidden unless CARSXE_ENABLE_WATCHLIST=1", () => {
  for (const env of [{}, { CARSXE_ENABLE_WATCHLIST: "0" }]) {
    const help = runCliWith({ env }, "--help");
    assert.equal(help.status, 0, help.stderr);
    assert.doesNotMatch(help.stdout, /watchlist/i);
    const result = runCliWith({ env }, "watchlist", "list");
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /unknown command 'watchlist'/);
    assert.deepEqual(result.requests, []);
  }
  assert.match(runCliWith(enabled, "--help").stdout, /^ {2}watchlist\s/m);
});

test("the README does not mention watchlist", () => {
  const readme = fs.readFileSync(path.join(__dirname, "../README.md"), "utf8");
  assert.doesNotMatch(readme, /watchlist/i);
});

test("watchlist --help shows no credit cost", () => {
  const actions = [
    "register",
    "list",
    "unregister",
    "dashboard",
    "test",
    "events",
  ];
  for (const args of [[], ...actions.map((action) => [action])]) {
    const help = runCliWith(enabled, "watchlist", ...args, "--help");
    assert.equal(help.status, 0, help.stderr);
    assert.doesNotMatch(help.stdout, /credit/i);
  }
});

test("watchlist register sends the VINs, events and optional settings", () => {
  const args = [
    "watchlist",
    "register",
    ...VINS.flatMap((vin) => ["--vin", vin]),
    "--event",
    "recall_new",
    "--event",
    "value_shift",
    "--webhook-url",
    "https://example.com/hook",
  ];
  const body = {
    vins: VINS,
    events: ["recall_new", "value_shift"],
    webhook_url: "https://example.com/hook",
  };
  assertJson("POST", args, "watchlist/register", body, enabled);
  assertJson(
    "POST",
    [
      ...args,
      "--metadata",
      '{"fleet_id":"a"}',
      "--interval-days",
      "7",
      "--threshold-percent",
      "2.5",
      "--comparison-days",
      "30",
    ],
    "watchlist/register",
    {
      ...body,
      metadata: { fleet_id: "a" },
      value_alert: {
        interval_days: 7,
        threshold_percent: 2.5,
        comparison_days: 30,
      },
    },
    enabled,
  );
  for (const bad of [
    ["--metadata", "[1]"],
    ["--threshold-percent", "5%"],
  ]) {
    const result = runCliWith(enabled, ...args, ...bad);
    assert.notEqual(result.status, 0);
    assert.deepEqual(result.requests, []);
  }
});

test("watchlist list, status, events, dashboard and test send their requests", () => {
  const page = ["--limit", "25", "--cursor", "c1"];
  const query = "limit=25&cursor=c1";
  assertGet(["watchlist", "list"], "watchlist", "", enabled);
  assertGet(["watchlist", "status", ...page], "watchlist", query, enabled);
  assertGet(
    ["watchlist", "events", ...page],
    "watchlist/events",
    query,
    enabled,
  );
  assertGet(["watchlist", "dashboard"], "watchlist/dashboard", "", enabled);
  assertJson(
    "POST",
    ["watchlist", "test", "--vin", VINS[0]],
    "watchlist/test",
    { vin: VINS[0] },
    enabled,
  );
});

test("watchlist unregister --yes needs no terminal", () => {
  assertJson(
    "DELETE",
    [...unregister, "--yes"],
    "watchlist/unregister",
    { vins: VINS },
    enabled,
  );
});

test("watchlist unregister refuses without a terminal, even if stdin says yes", () => {
  const result = runCliWith({ ...enabled, input: "y\n" }, ...unregister);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /without a terminal. Pass --yes/);
  assert.deepEqual(result.requests, []);
});

test("watchlist unregister removes the VINs after a yes", () => {
  for (const input of ["y\n", "YES\n"]) {
    const result = runCliWith({ ...terminal, input }, ...unregister, "--raw");
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stderr, new RegExp(`${VINS.join(", ")}\\? \\[y/N\\]`));
    assert.match(result.stderr, /FETCH .*"DELETE".*watchlist\/unregister/);
    assert.equal(result.stdout, '{"success":true}\n');
  }
});

test("watchlist unregister does nothing after any other answer", () => {
  // The last one is Ctrl+D.
  for (const input of ["n\n", "\n", "yep\n", ""]) {
    const result = runCliWith({ ...terminal, input }, ...unregister);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Canceled/);
    assert.deepEqual(result.requests, []);
  }
});
