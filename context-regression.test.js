import {test} from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {analyze} from "./analyzer.js";
import {inspectCalendar} from "./calendar-reader.js";
import {readHtml} from "./html-reader.js";

// Casos da rodada anterior: agora servem como regressão, não como teste independente.
for (const kind of ["NS", "NL"]) for (let i = 1; i <= 6; i++) {
  const id = kind + String(i).padStart(2, "0");
  test(`regressão de contexto ${id}`, async () => {
    const r = await analyze(await readFile(new URL(`./evaluation/regression-fixtures/${id}.eml`, import.meta.url)), {mode:"eml"});
    if (kind === "NS") assert.ok(r.score >= 3, `${id}: ${r.score}`);
    else { assert.ok(r.score < 3); assert.equal(r.classification, "BAIXO RISCO"); }
    if (id === "NS06") assert.match(r.pdfChecks[0].text, /informe sua senha/);
    if (id === "NS05") assert.equal(r.calendarChecks[0].links.length, 1);
  });
}
test("uma citação educativa não esconde pedido ou formulário fora dela", async () => {
  for (const suffix of ["Agora informe sua senha em https://acesso.example/validar", '<form><input type="password"></form>']) {
    const r = await analyze('From: a@origem.example\nContent-Type: text/html\n\nTreinamento: "urgente informe sua senha". ' + suffix);
    assert.ok(r.score >= 3);
  }
});
test("negação não apaga um pedido posterior na mesma frase", async () => {
  const r = await analyze("Nunca envie sua senha, mas informe seu codigo de verificacao imediatamente.");
  assert.equal(r.score, 4);
});
test("DKIM ausente não é apresentado como falha", async () => {
  const r = await analyze("From: a@origem.example\nAuthentication-Results: mx.example; dkim=none\n\nReunião confirmada.");
  assert.equal(r.score, 0);
  assert.deepEqual(r.auth.dkim, ["none"]);
});
test("URL exibida sem esquema também é comparada", () => {
  assert.deepEqual(readHtml('<a href="https://outro.example/a">portal.example/identidade</a>').mismatches, ["portal.example → outro.example"]);
});
test("imagem com pouco texto é inconclusiva mesmo duplicando alternativas MIME", async () => {
  const r = await analyze('From: a@origem.example\nContent-Type: multipart/alternative; boundary=x\n\n--x\nContent-Type: text/plain\n\nVeja a imagem em anexo.\n--x\nContent-Type: text/html\n\nVeja a imagem em anexo.<img src="https://imagem.example/a">\n--x--');
  assert.equal(r.score, 0);
  assert.equal(r.classification, "INCONCLUSIVO");
});
test("convite normal, linhas dobradas, conteúdo inválido e tamanho excessivo", () => {
  const raw = new TextEncoder().encode('BEGIN:VCALENDAR\r\nSUMMARY:Reunião\r\nDESCRIPTION:Agenda de trabalho\\nSem alteração.\r\nURL:https://agenda.example/\r\n reuniao\r\nEND:VCALENDAR');
  const r = inspectCalendar(raw, "agenda.ics");
  assert.equal(r.status, "inspecionado");
  assert.deepEqual(r.links, ["https://agenda.example/reuniao"]);
  assert.equal(inspectCalendar(new Uint8Array(262145), "grande.ics").status, "não analisado");
  assert.equal(inspectCalendar(new TextEncoder().encode("inválido"), "ruim.ics").status, "não analisado");
});
