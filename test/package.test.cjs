const assert = require("node:assert/strict");
const { execFileSync, execSync, spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const root = path.join(__dirname, "..");

// npm runs through a shell because it is npm.cmd on Windows, which Node cannot
// start directly.

test("npm publish does not auto-correct package.json", () => {
  // Without these, the dry run cannot ask npm for a publish token in CI.
  const env = { ...process.env };
  delete env.ACTIONS_ID_TOKEN_REQUEST_URL;
  delete env.ACTIONS_ID_TOKEN_REQUEST_TOKEN;
  // --force skips the check that this version is not on npm yet.
  // --ignore-scripts stops prepublishOnly from rebuilding dist during other tests.
  const result = spawnSync(
    "npm publish --dry-run --force --ignore-scripts --loglevel=warn",
    { cwd: root, encoding: "utf8", env, shell: true },
  );
  if (result.error) throw result.error;
  const output = result.stdout + result.stderr;
  assert.equal(result.status, 0, output);
  assert.doesNotMatch(output, /auto-corrected/, output);
});

test("the packed package installs the carsxe command", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "carsxe-cli-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  // The folder goes in the environment so that the shell never parses its path.
  execSync("npm pack --ignore-scripts", {
    cwd: root,
    env: { ...process.env, npm_config_pack_destination: dir },
    stdio: "pipe",
  });
  // Find the file by name: the --json output differs between npm 11 and 12.
  const tarball = fs.readdirSync(dir).find((file) => file.endsWith(".tgz"));
  assert.ok(tarball, "npm pack did not create a .tgz file");
  execFileSync("tar", ["-xzf", tarball], { cwd: dir });

  const packed = path.join(dir, "package");
  const pkg = JSON.parse(
    fs.readFileSync(path.join(packed, "package.json"), "utf8"),
  );
  assert.ok(pkg.bin?.carsxe, "The packed package.json has no bin.carsxe");
  const script = fs.readFileSync(path.join(packed, pkg.bin.carsxe), "utf8");
  assert.match(script, /^#!\/usr\/bin\/env node\n/);
});
