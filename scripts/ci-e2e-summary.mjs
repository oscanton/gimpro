import { readFileSync } from "node:fs";
const file = process.argv[2];
try {
  const report = JSON.parse(readFileSync(file, "utf8"));
  const failures = [];
  function walk(suites = []) {
    for (const suite of suites) {
      for (const spec of suite.specs ?? []) {
        for (const test of spec.tests ?? []) {
          const results = test.results ?? [];
          const failing = results.find((result) => result.status !== "passed" && result.status !== "skipped");
          if (test.status === "unexpected" || results.at(-1)?.status === "failed" || failing) {
            const error = results.at(-1)?.error ?? failing?.error;
            failures.push("FAIL " + spec.title);
            if (error?.message) failures.push(String(error.message).replace(/\\x1b\\[[0-9;]*m/g, "").slice(0, 130));
            if (error?.stack) failures.push(String(error.stack).split("\\n").find((line) => /app\\.js|spec\\.js|error/i.test(line))?.slice(0, 130) ?? "");
          }
        }
      }
      walk(suite.suites);
    }
  }
  walk(report.suites);
  if (!failures.length) failures.push("E2E exit failure without test-level error");
  console.log(failures.filter(Boolean).slice(0, 8).join("\n"));
} catch (error) {
  console.log("Unable to parse Playwright JSON: " + error.message);
}
