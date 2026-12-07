import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { resolve, join } from "node:path";

// Baixa só os oito arquivos fixados do acervo; não segue links dos e-mails.
const destination = resolve(
  process.argv[2] || fileURLToPath(new URL("./.cache", import.meta.url)),
);
const samples = JSON.parse(
  await readFile(new URL("./sources.json", import.meta.url), "utf8"),
);
await mkdir(destination, { recursive: true });
for (const sample of samples) {
  const response = await fetch(sample.download, {
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`${sample.id}: HTTP ${response.status}`);
  const parts = [];
  let size = 0;
  for await (const part of response.body) {
    size += part.length;
    if (size > 2 * 1024 * 1024) throw new Error("Amostra excede 2 MiB");
    parts.push(part);
  }
  const raw = Buffer.concat(parts);
  if (createHash("sha256").update(raw).digest("hex") !== sample.sha256)
    throw new Error(`${sample.id}: SHA-256 divergente`);
  await writeFile(join(destination, sample.file), raw);
  console.log(`${sample.id}: arquivo de dados salvo, hash conferido`);
}
