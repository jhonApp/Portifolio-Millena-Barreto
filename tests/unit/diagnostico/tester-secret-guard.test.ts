import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// RF-01: static guards that keep the tester secret out of logs, browser storage and the entry page.
const ROOT = path.resolve(import.meta.dirname, "../../..");
const read = (file: string) => readFileSync(path.join(ROOT, file), "utf8");

function consoleCalls(source: string): string[] {
  const calls: string[] = [];
  const start = /console\.(log|info|warn|error|debug)\s*\(/g;
  let match: RegExpExecArray | null;
  while ((match = start.exec(source))) {
    let depth = 1;
    let i = start.lastIndex;
    for (; i < source.length && depth > 0; i++) {
      if (source[i] === "(") depth++;
      else if (source[i] === ")") depth--;
    }
    calls.push(source.slice(match.index, i));
  }
  return calls;
}

describe("tester secret guards", () => {
  it("no console call in the tester code names the secret or the parameter", () => {
    const files = [
      "lib/diagnostico/tester-access.ts",
      "lib/diagnostico/tester-param.ts",
      "lib/diagnostico/analytics-snippet.ts",
      "lib/diagnostico/env.ts",
      "app/api/diagnostico/attempts/route.ts",
      "components/Diagnostico/RegistrationForm.tsx",
    ];
    for (const file of files) {
      for (const call of consoleCalls(read(file))) {
        // Text inside quotes is a fixed message; only the arguments are inspected.
        const withoutStrings = call.replace(/"[^"]*"|'[^']*'|`[^`]*`/g, '""');
        expect(withoutStrings, `${file}: ${call}`).not.toMatch(/secret|teste|param|TESTER_/i);
      }
    }
  });

  it("the registration form never writes cookies or browser storage", () => {
    expect(read("components/Diagnostico/RegistrationForm.tsx")).not.toMatch(
      /localStorage|sessionStorage|document\.cookie|indexedDB/,
    );
  });

  it("the entry page does not read the teste parameter", () => {
    const source = read("app/diagnostico-estilo/page.tsx");
    expect(source).not.toMatch(/teste/);
    expect(source).not.toMatch(/useSearchParams/);
  });

  it("the tester settings in .env.example have no value", () => {
    const lines = read(".env.example").split(/\r?\n/);
    for (const key of ["TESTER_ACCESS_SECRET", "TESTER_ACCESS_EMAILS"]) {
      const line = lines.find((l) => l.startsWith(`${key}=`));
      expect(line, key).toBeDefined();
      expect(line!.slice(key.length + 1).trim(), key).toBe("");
    }
  });

  it("the layout builds the Analytics script from the sanitizing builder", () => {
    expect(read("app/layout.jsx")).toContain("gaConfigScript(");
  });
});
