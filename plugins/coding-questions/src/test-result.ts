/** The teacher supplies a complete test process recipe, not a language profile. */
export type CodingTests = {
  program: string;
  args: string[];
  code: string;
};

/** An optional recipe behind the Run button. Code is stdin, often empty. */
export type CodingRun = { program: string; args: string[]; code?: string };

export type CodingTestCase = { name: string; passed: boolean; expected?: string; actual?: string };

const MAX_CASES = 50, MAX_CASE_TEXT = 2_000;

/** Reads the array a test driver writes to results.json. Anything malformed yields undefined, so the plain output still shows. */
export function readTestCases(value: unknown): CodingTestCase[] | undefined {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_CASES) return undefined;
  const text = (entry: unknown) => {
    const string = typeof entry === "string" ? entry : JSON.stringify(entry) ?? String(entry);
    return string.length > MAX_CASE_TEXT ? `${string.slice(0, MAX_CASE_TEXT)}…` : string;
  };
  const cases: CodingTestCase[] = [];
  for (const entry of value as unknown[]) {
    if (entry === null || typeof entry !== "object") return undefined;
    const { name, passed, expected, actual } = entry as Record<string, unknown>;
    if (typeof name !== "string" || !/\S/.test(name) || typeof passed !== "boolean") return undefined;
    cases.push({ name: text(name), passed, ...(expected === undefined ? {} : { expected: text(expected) }), ...(actual === undefined ? {} : { actual: text(actual) }) });
  }
  return cases;
}

/** A test-process observation, never a claim that the learner's code is correct. */
export type CodingTestResult = {
  status: "passed" | "failed" | "error";
  exitCode: number | null;
  stdout: string;
  stderr: string;
  stdoutTruncated: boolean;
  stderrTruncated: boolean;
  message?: string;
  cases?: CodingTestCase[];
};

/** Defensive reading of saved plugin data; never coerce or infer a missing result. */
export function readTestResult(value: unknown): CodingTestResult | null {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  const result = value as Record<string, unknown>;
  if (result.status !== "passed" && result.status !== "failed" && result.status !== "error") return null;
  if (result.exitCode !== null && (typeof result.exitCode !== "number" || !Number.isSafeInteger(result.exitCode))) return null;
  if (result.status === "passed" && result.exitCode !== 0) return null;
  if (result.status === "failed" && (result.exitCode === null || result.exitCode === 0)) return null;
  if (typeof result.stdout !== "string" || typeof result.stderr !== "string" || typeof result.stdoutTruncated !== "boolean" || typeof result.stderrTruncated !== "boolean") return null;
  if (result.message !== undefined && typeof result.message !== "string") return null;
  if (result.cases === undefined) return result as CodingTestResult;
  const { cases: saved, ...rest } = result;
  const cases = readTestCases(saved);
  return { ...rest, ...(cases ? { cases } : {}) } as CodingTestResult;
}
