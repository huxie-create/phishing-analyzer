import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { analyze, RULES_VERSION } from "../analyzer.js";
import { synthetic } from "./synthetic.js";

// Os arquivos reais ficam fora do repositório; a origem é fixada por commit e hash.
const corpusDir = resolve(
  process.argv[2] || fileURLToPath(new URL("./.cache", import.meta.url)),
);
const output = resolve(process.argv[3] || join(corpusDir, "results.json"));
const real = JSON.parse(
  await readFile(new URL("./sources.json", import.meta.url), "utf8"),
);
const rows = [];
for (const item of [...real, ...synthetic]) {
  const raw = item.raw
    ? Buffer.from(item.raw, "utf8")
    : await readFile(join(corpusDir, item.file));
  const sha256 = createHash("sha256").update(raw).digest("hex");
  if (item.sha256 && sha256 !== item.sha256)
    throw new Error(`Amostra alterada: ${item.id}`);
  const start = performance.now();
  const r = await analyze(raw, { mode: "eml" });
  const flagged = r.score >= 3;
  rows.push({
    id: item.id,
    name: item.name,
    kind: item.kind,
    expected: item.expected,
    score: r.score,
    classification: r.classification,
    pass:
      item.expected === "review"
        ? flagged
        : !flagged && r.classification !== "INCONCLUSIVO",
    evidence: r.evidence.map((e) => ({ title: e.title, points: e.points })),
    missing: r.missing,
    notes: r.notes,
    ms: Math.round((performance.now() - start) * 100) / 100,
    sha256,
    source: item.source || null,
  });
}
const results = {
  date: new Date().toISOString(),
  rulesVersion: RULES_VERSION,
  criterion:
    "Encaminhar para revisão quando a pontuação for >= 3; controles legítimos devem ficar abaixo de 3. Baixo risco não é garantia de segurança.",
  rows,
  summary: {
    total: rows.length,
    passed: rows.filter((r) => r.pass).length,
    realFlagged: rows.filter((r) => r.kind === "real" && r.pass).length,
    syntheticFlagged: rows.filter(
      (r) => r.kind === "phishing sintetico" && r.pass,
    ).length,
    legitimateLow: rows.filter((r) => r.kind === "legitimo sintetico" && r.pass)
      .length,
  },
};
await writeFile(output, JSON.stringify(results, null, 2));
console.table(
  rows.map(({ id, name, score, pass }) => ({
    id,
    name,
    score,
    expectedMet: pass,
  })),
);
console.log(JSON.stringify(results.summary));
