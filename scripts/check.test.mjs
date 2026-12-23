import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { dependencyErrors, markdownErrors, scanRepository, sensitiveFindings, sourceErrors } from "./check.mjs";

function workspace(t) {
  const dir = mkdtempSync(join(tmpdir(), "harbor-repo-test-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test("Markdown checks resolve nested and encoded links without treating code examples as links", (t) => {
  const dir = workspace(t);
  mkdirSync(join(dir, "docs"));
  writeFileSync(join(dir, "README.md"), "# Readme\n");
  writeFileSync(join(dir, "docs", "with spaces.md"), "# Page\n");
  assert.deepEqual(markdownErrors("docs/index.md", "[root](../README.md#readme) [space](with%20spaces.md)\n```md\n[example](missing.md)\n```", dir), []);
  assert.equal(markdownErrors("docs/index.md", "[missing](absent.md)", dir).length, 1);
  assert.equal(markdownErrors("docs/index.md", "[escape](../../outside.md)", dir).length, 1);
});

test("Markdown checks resolve heading anchors in the same page and in other pages", (t) => {
  const dir = workspace(t);
  const page = "# Icons & Images\n\n## `site.json` [Fields](other.md)\n\n## Limits\n\n## Limits\n\n```sh\n# not a heading\n```\n";
  writeFileSync(join(dir, "page.md"), page);
  assert.deepEqual(markdownErrors("index.md", "[a](page.md#icons--images) [b](page.md#sitejson-fields) [c](page.md#limits-1)", dir), []);
  assert.deepEqual(markdownErrors("page.md", "# Top\n[here](#top)", dir), []);
  assert.equal(markdownErrors("index.md", "[gone](page.md#removed) [code](page.md#not-a-heading)", dir).length, 2);
});

test("Source rules reject a second way of doing what one reviewed helper owns", () => {
  assert.equal(sourceErrors("server/feeds.go", "resp, err := http.Get(address)").length, 1);
  assert.equal(sourceErrors("server/feeds.go", "client := new(http.Client)").length, 1);
  assert.equal(sourceErrors("server/feeds.go", "func load(client *http.Client) error {").length, 0);
  assert.equal(sourceErrors("server/feeds_test.go", "resp, err := http.Get(address)").length, 0);
  assert.equal(sourceErrors("server/feeds.go", "err := os.WriteFile(path, raw, 0600)").length, 1);
  assert.equal(sourceErrors("server/web/app.ts", "card.innerHTML = item.name;").length, 1);
  assert.equal(sourceErrors("server/web/app.ts", "// @ts-ignore\nconst value = data as any;").length, 1);
  assert.equal(sourceErrors("docs/overview.md", "Harbor \u8d77\u59cb\u9875").length, 1);
});

test("Source rules count canonical uses and report where the extra one may be", () => {
  const canonical = "const response = await fetch(path);\n";
  assert.deepEqual(sourceErrors("server/web/app.ts", canonical), []);
  const [error] = sourceErrors("server/web/app.ts", `${canonical}await fetch("/api/services");\n`);
  assert.match(error, /^server\/web\/app\.ts:1, 2: Call api\(\).*2 uses, 1 allowed/);
});

test("Dependency checks allow only the TypeScript compiler", () => {
  assert.deepEqual(dependencyErrors('{"devDependencies":{"typescript":"1.0.0"}}', "module harbor\n\ngo 1.26.0\n"), []);
  assert.equal(dependencyErrors('{"dependencies":{"example-ui":"1.0.0"}}', "module harbor\n\nrequire module.example/router v1.0.0\n").length, 2);
});

test("Privacy checks report risky files without printing their contents", () => {
  assert.equal(sensitiveFindings("data/services.json", "{}")[0].rule, "runtime data, secret file, or generated artifact");
  assert.equal(sensitiveFindings(".env.example", ["HARBOR_ADMIN_PASSWORD=", ""].join("\n")).length, 0);
  const credential = "gh" + "p_" + "A".repeat(30);
  const findings = sensitiveFindings("sample.txt", credential);
  assert.equal(findings.length, 1);
  assert.ok(!JSON.stringify(findings).includes(credential));
  assert.equal(sensitiveFindings("notes.md", "C:" + "/Users/" + "sample/private").length, 1);
});

test("URL allowlists are exact and file scoped and do not suppress credential findings", () => {
  const url = "https://" + "public-service.org/icon.png";
  const allowlist = [{ url, files: ["ASSETS.md"], reason: "Public asset" }];
  assert.equal(sensitiveFindings("ASSETS.md", url, allowlist).length, 0);
  assert.equal(sensitiveFindings("notes.md", url, allowlist).length, 1);
  assert.equal(sensitiveFindings("ASSETS.md", `${url}?private=true`, allowlist).length, 1);
  const privateURL = "http://" + "192.168.23.45:8080";
  assert.equal(sensitiveFindings("notes.md", privateURL).length, 1);
  assert.equal(sensitiveFindings("notes.md", "https://service.example/path").length, 0);
  const credentialURL = "https://" + "user:secret@service.example/";
  assert.ok(sensitiveFindings("notes.md", credentialURL).some((f) => f.rule === "credentials embedded in URL"));
});

test("Scan catches staged content even after the working copy is sanitized, and skips ignored files", (t) => {
  const dir = workspace(t);
  const git = (...args) => execFileSync("git", args, { cwd: dir, stdio: "pipe" });
  git("init", "-q");
  writeFileSync(join(dir, ".gitignore"), ".env\n");
  writeFileSync(join(dir, ".env"), "private local settings");
  const secret = "API_" + "KEY=" + "synthetic-secret-value";
  writeFileSync(join(dir, "notes.txt"), secret);
  git("add", "notes.txt");
  writeFileSync(join(dir, "notes.txt"), "Sanitized working copy\n");
  writeFileSync(join(dir, "untracked.txt"), secret);
  const findings = scanRepository(dir);
  assert.ok(findings.some((f) => f.file === "notes.txt" && f.snapshot === "index"));
  assert.ok(findings.some((f) => f.file === "untracked.txt" && f.snapshot === "working tree"));
  assert.ok(!findings.some((f) => f.file === ".env"));
  assert.ok(!findings.some((f) => f.file === "notes.txt" && f.snapshot === "working tree"));
});
