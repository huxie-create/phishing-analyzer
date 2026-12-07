import { test } from "node:test";
import assert from "node:assert/strict";
import { analyze, classify, report, MAX_BYTES } from "./analyzer.js";
import { suspicious, ordinary } from "./samples.js";

test("exemplo suspeito soma 10 pontos em cinco categorias", async () => {
  const r = await analyze(suspicious);
  assert.equal(r.score, 10);
  assert.equal(r.evidence.length, 5);
  assert.equal(r.classification, "ALTO RISCO");
  assert.equal(r.attachments.length, 0); // O exemplo só menciona um arquivo.
  assert.deepEqual(r.mentions, ["atualizacao_seguranca.zip"]);
});
test("exemplo comum não aciona as regras", async () => {
  const r = await analyze(ordinary);
  assert.equal(r.score, 0);
  assert.equal(r.classification, "BAIXO RISCO");
  assert.deepEqual(r.auth.spf, ["pass"]);
});
test("limites da classificação", () => {
  for (const [score, expected] of [
    [0, "BAIXO RISCO"],
    [2, "BAIXO RISCO"],
    [3, "MÉDIO RISCO"],
    [5, "MÉDIO RISCO"],
    [6, "ALTO RISCO"],
    [10, "ALTO RISCO"],
  ])
    assert.equal(classify(score), expected);
});
test("urgência e credenciais somam quatro, sem duplicar palavras", async () => {
  const r = await analyze("Urgente, urgente: informe sua senha imediatamente.");
  assert.equal(r.score, 4);
  assert.equal(r.classification, "MÉDIO RISCO");
});
test("cabeçalhos vazios não capturam a linha seguinte", async () => {
  const r = await analyze("From:\nReply-To:\nSubject: Aviso\n\nOlá.");
  assert.equal(r.sender, "");
  assert.equal(r.reply, "");
  assert.equal(r.score, 0);
});
test("cabeçalho forjado dentro do corpo não conta como autenticação", async () => {
  const r = await analyze(
    "From: a@empresa.example\nSubject: Aviso\n\nAuthentication-Results: spf=fail\nOlá.",
  );
  assert.deepEqual(r.auth.spf, []);
  assert.equal(r.score, 0);
});
test("mensagem sem cabeçalhos informa análise parcial", async () => {
  const r = await analyze("Olá, o chamado foi atualizado.");
  assert.ok(r.missing.includes("Sem Authentication-Results"));
});

test("EML iniciado por cabeçalho de transporte mantém remetente e autenticação", async () => {
  for (const first of [
    "Received: from mx.example by inbox.example",
    "Return-Path: <a@empresa.example>",
    "X-Mailer: exemplo",
  ]) {
    const r = await analyze(
      `${first}\nFrom: a@empresa.example\nAuthentication-Results: mx.example; spf=fail\n\nOlá.`,
    );
    assert.equal(r.sender, "a@empresa.example");
    assert.deepEqual(r.auth.spf, ["fail"]);
    assert.equal(r.score, 2);
  }
});
test("EML multipart CRLF decodifica corpo e reconhece anexo MIME", async () => {
  const raw = [
    'From: "Suporte" <a@empresa.example>',
    "Reply-To: a@empresa.example",
    "Subject: Aviso",
    "MIME-Version: 1.0",
    "Content-Type: multipart/mixed; boundary=x",
    "",
    "--x",
    "Content-Type: text/plain; charset=utf-8",
    "Content-Transfer-Encoding: base64",
    "",
    "T2zDoSwgbXVuZG8u",
    "--x",
    "Content-Type: application/zip",
    'Content-Disposition: attachment; filename="arquivo.zip"',
    "Content-Transfer-Encoding: base64",
    "",
    "dGVzdGU=",
    "--x--",
  ].join("\r\n");
  const r = await analyze(raw);
  assert.deepEqual(r.attachments, ["arquivo.zip"]);
  assert.equal(r.score, 2);
  assert.equal(r.sender, "a@empresa.example");
});
test("texto em português mantém remetente e não inventa anexo MIME", async () => {
  const r = await analyze(
    suspicious.replace(/^From:/, "De:").replace(/^Subject:/m, "Assunto:"),
  );
  assert.equal(r.sender, "notificacoes@empresa-exemplo.example");
  assert.equal(r.score, 10);
});
test("resultados de autenticação aceitam espaços e cabeçalhos dobrados", async () => {
  const r = await analyze(
    "From: a@empresa.example\nAuthentication-Results: mx.example;\n SPF = fail; DKIM = none; DMARC = fail\n\nOlá.",
  );
  assert.deepEqual(r.auth.spf, ["fail"]);
  assert.equal(r.score, 2);
});
test("relatório inclui evidências e mantém baixo risco sem afirmar phishing", async () => {
  const high = report(await analyze(suspicious));
  assert.match(high, /## Evidências/);
  assert.match(high, /10\/10/);
  assert.match(high, /hxxps:\/\//);
  const low = report(await analyze(ordinary));
  assert.match(low, /Nenhum sinal/);
  assert.match(low, /não garante segurança/);
});
test("entrada vazia e arquivos grandes são rejeitados", async () => {
  await assert.rejects(analyze("  "), /Cole um e-mail/);
  await assert.rejects(analyze("x".repeat(MAX_BYTES + 1)), /2 MB/);
});
