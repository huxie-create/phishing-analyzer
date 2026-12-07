import React, { useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { report } from "./report.js";
import { previewEmail, MAX_BYTES } from "./email-input.js";
import { analyzeInWorker } from "./worker-client.js";
import { suspicious, ordinary } from "./samples.js";
import "./style.css";

function Shield({ size = 22 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M12 3 20 6v6c0 5-8 9-8 9S4 17 4 12V6l8-3Z"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path d="m8 12 3 3 5-6" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

function App() {
  const [text, setText] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [filename, setFilename] = useState("");
  const [originalFile, setOriginalFile] = useState(null);
  const fileRef = useRef(null);
  const requestRef = useRef(0);
  const controllerRef = useRef(null);
  // Descarta resultados antigos quando o usuário muda a entrada.
  function update(value, name = "", original = null) {
    requestRef.current++;
    controllerRef.current?.abort();
    controllerRef.current = null;
    setBusy(false);
    setText(value);
    setFilename(name);
    setOriginalFile(original);
    setResult(null);
    setError("");
  }
  async function upload(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setResult(null);
    setError("");
    if (!/\.(txt|eml)$/i.test(file.name)) {
      setError("Escolha um arquivo .txt ou .eml.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setError("O limite é 2 MB por mensagem.");
      return;
    }
    update("");
    const request = requestRef.current;
    setBusy(true);
    try {
      const bytes = await file.arrayBuffer();
      if (request !== requestRef.current) return;
      const isEml = /\.eml$/i.test(file.name);
      update(
        isEml ? previewEmail(bytes) : new TextDecoder().decode(bytes),
        file.name,
        isEml ? bytes : null,
      );
    } catch {
      if (request === requestRef.current)
        setError(
          "Não foi possível ler o arquivo. Tente selecioná-lo novamente.",
        );
    } finally {
      if (request === requestRef.current) setBusy(false);
    }
  }
  async function run(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setResult(null);
    const request = ++requestRef.current;
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    try {
      const next = await analyzeInWorker(originalFile || text, {
        mode: originalFile ? "eml" : "auto",
        signal: controller.signal,
      });
      if (request === requestRef.current) setResult(next);
    } catch (e) {
      if (request === requestRef.current)
        setError(e.message || "Não foi possível ler esta mensagem.");
    } finally {
      if (request === requestRef.current) {
        setBusy(false);
        controllerRef.current = null;
      }
    }
  }
  function download() {
    const url = URL.createObjectURL(
      new Blob([report(result)], { type: "text/markdown;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "analise-phishing.md";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const level = !result
    ? "idle"
    : result.classification === "INCONCLUSIVO"
      ? "medium"
      : result.score >= 6
        ? "high"
        : result.score >= 3
          ? "medium"
          : "low";
  return (
    <>
      <header className="topbar">
        <a href="#" className="brand">
          <span className="brand-icon">
            <Shield />
          </span>
          Phishing<span>Analyzer</span>
        </a>
        <span className="local">
          <i /> Análise no seu navegador
        </span>
      </header>
      <main>
        <section className="intro">
          <div className="eyebrow">
            LABORATÓRIO DE CIBERSEGURANÇA <span>01 / E-MAIL</span>
          </div>
          <h1>
            Investigue antes
            <br />
            de <em>clicar.</em>
          </h1>
          <p>
            Um e-mail estranho? Encontre sinais de phishing
            <br className="desktop" /> e entenda o motivo de cada alerta.
          </p>
          <p className="triage-notice">Triagem experimental. Use para investigar suspeitas, não para liberar links ou anexos.</p>
        </section>
        <div className="workspace">
          <form onSubmit={run} className="panel input-panel">
            <div className="panel-heading">
              <div>
                <span className="step">01</span>
                <h2>Sua mensagem</h2>
              </div>
              <span className="format">.TXT / .EML</span>
            </div>
            <div className="sample-row">
              <span>Experimente:</span>
              <button
                type="button"
                disabled={busy}
                onClick={() => update(suspicious)}
              >
                Exemplo suspeito ↗
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => update(ordinary)}
              >
                Exemplo comum ↗
              </button>
            </div>
            <label htmlFor="email">
              Cole o e-mail, incluindo os cabeçalhos se disponíveis
            </label>
            <textarea
              id="email"
              value={text}
              onChange={(e) => update(e.target.value)}
              placeholder={
                "From: remetente@exemplo.com\nSubject: assunto da mensagem\n\nCole o conteúdo do e-mail aqui…"
              }
              spellCheck="false"
              disabled={busy}
            />
            <div className="input-meta">
              <button
                type="button"
                className="upload"
                disabled={busy}
                onClick={() => fileRef.current.click()}
              >
                ↑ {filename || "Escolher arquivo"}
              </button>
              <span>
                Até 2 MB · {text.length.toLocaleString("pt-BR")} caracteres
              </span>
              <input
                ref={fileRef}
                type="file"
                accept=".txt,.eml"
                onChange={upload}
                disabled={busy}
                hidden
              />
            </div>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <div className="actions">
              <button className="primary" disabled={busy || !text.trim()}>
                <Shield size={18} />
                {busy ? "Analisando…" : "Analisar mensagem"}
                <span>→</span>
              </button>
              <button
                type="button"
                className="clear"
                onClick={() => update("")}
              >
                {busy ? "Cancelar" : "Limpar"}
              </button>
            </div>
            <p className="privacy">
              O conteúdo é processado em memória. Esta aplicação não o envia a
              servidores nem mantém histórico.
            </p>
          </form>
          <section
            className={"panel result-panel " + level}
            aria-live="polite"
            aria-busy={busy}
          >
            <div className="panel-heading">
              <div>
                <span className="step">02</span>
                <h2>Resultado da análise</h2>
              </div>
              <span className="status-dot" />
            </div>
            {!result ? (
              <div className="empty">
                <div className="scan-icon">
                  <Shield size={54} />
                </div>
                <span className="eyebrow">AGUARDANDO MENSAGEM</span>
                <h3>As pistas aparecem aqui.</h3>
                <p>
                  Adicione uma mensagem e veja os sinais
                  <br />
                  encontrados, com explicações simples.
                </p>
                <div className="ghost">
                  <span>Remetente e domínio</span>
                  <span>—</span>
                </div>
                <div className="ghost">
                  <span>Conteúdo e autenticação</span>
                  <span>—</span>
                </div>
                <div className="ghost">
                  <span>Links e nomes de arquivos</span>
                  <span>—</span>
                </div>
              </div>
            ) : (
              <>
                <div className="score-row">
                  <div
                    className="score"
                    style={{ "--progress": `${result.score * 10}%` }}
                  >
                    <div>
                      <strong>{result.score}</strong>
                      <small>/ 10 pontos</small>
                    </div>
                  </div>
                  <div>
                    <span className="risk-label">{result.assessment.label}</span>
                    <h3>
                      {result.classification === "INCONCLUSIVO"
                        ? "Não foi possível concluir."
                        : result.score >= 6
                          ? "Vale investigar."
                          : result.score >= 3
                            ? "Confira com atenção."
                            : "Segurança não verificada."}
                    </h3>
                    <p>
                      {result.evidence.length}{" "}
                      {result.evidence.length === 1
                        ? "categoria de alerta"
                        : "categorias de alerta"}
                      <br />
                      Pontuação por regras, não probabilidade.
                    </p>
                  </div>
                </div>
                <div className="assessment" role="note">
                  <p><strong>{result.assessment.action}</strong></p>
                  <p>Identidade do remetente e segurança dos links não verificadas.</p>
                  {result.assessment.coverage.unexamined.length>0 && <p>Conteúdo não examinado: {result.assessment.coverage.unexamined.join('; ')}.</p>}
                </div>
                <div className="stats">
                  <div>
                    <strong>{result.links.length}</strong>
                    <span>links extraídos</span>
                  </div>
                  <div>
                    <strong>{result.attachments.length}</strong>
                    <span>anexos MIME</span>
                  </div>
                  <div>
                    <strong>{result.evidence.length}</strong>
                    <span>sinais encontrados</span>
                  </div>
                </div>
                <div className="evidence-list">
                  {result.evidence.map((e, i) => (
                    <details key={e.title} open={i === 0}>
                      <summary>
                        <span>{e.title}</span>
                        <b>+{e.points}</b>
                      </summary>
                      <p className="detail-value">{e.detail}</p>
                      <p>{e.reason}</p>
                    </details>
                  ))}
                  {!result.evidence.length && (
                    <p>
                      Nenhuma regra foi acionada. Isso não garante que a
                      mensagem seja segura.
                    </p>
                  )}
                </div>
                <details className="technical">
                  <summary>Ver dados extraídos</summary>
                  <dl>
                    <dt>Assunto</dt>
                    <dd>{result.subject || "Não disponível"}</dd>
                    <dt>Conteúdo examinado</dt>
                    <dd>
                      {result.representations.join(", ") || "Corpo ausente"}
                    </dd>
                    <dt>Remetente</dt>
                    <dd>{result.sender || "Não disponível"}</dd>
                    <dt>Reply-To</dt>
                    <dd>{result.reply || "Não disponível"}</dd>
                    <dt>Autenticação declarada</dt>
                    <dd>
                      {Object.entries(result.auth)
                        .map(
                          ([k, v]) =>
                            `${k.toUpperCase()}: ${v.join(", ") || "não disponível"}`,
                        )
                        .join(" · ")}
                    </dd>
                    <dt>Links (sem abrir)</dt>
                    <dd>
                      {result.links.map((l) => (
                        <code key={l}>{l}</code>
                      ))}
                    </dd>
                    <dt>Anexos MIME</dt>
                    <dd>
                      {result.attachments.join(", ") || "Nenhum detectado"}
                    </dd>
                    <dt>Nomes mencionados no texto</dt>
                    <dd>{result.mentions.join(", ") || "Nenhum"}</dd>
                    {!!result.pdfChecks.length && (
                      <>
                        <dt>Texto e links de PDF</dt>
                        <dd>
                          {result.pdfChecks.map((pdf) => (
                            <p key={pdf.filename}>
                              {pdf.filename}: {pdf.status}
                              {pdf.error
                                ? ` — ${pdf.error}`
                                : `; ${pdf.pages} página(s), ${pdf.links.length} link(s); ${pdf.textError || "texto extraído"}`}
                            </p>
                          ))}
                        </dd>
                      </>
                    )}
                    {!!result.calendarChecks?.length && <>
                      <dt>Convites de calendário</dt>
                      <dd>{result.calendarChecks.map(c => <p key={c.filename}>{c.filename}: {c.status}{c.error ? ` — ${c.error}` : `; ${c.links.length} link(s)`}</p>)}</dd>
                    </>}
                  </dl>
                </details>
                {result.notes.map((note) => (
                  <p className="missing" key={note}>
                    {note}
                  </p>
                ))}
                {!!result.missing.length && (
                  <p className="missing">
                    Análise parcial: {result.missing.join("; ")}.
                  </p>
                )}
                <button type="button" className="download" onClick={download}>
                  ↓ Baixar relatório .md
                </button>
              </>
            )}
          </section>
        </div>
        <section className="notes">
          <div>
            <span>01 / OBSERVE</span>
            <p>
              Domínios, urgência, credenciais, <br />
              autenticação declarada e arquivos.
            </p>
          </div>
          <div>
            <span>02 / ENTENDA</span>
            <p>
              Sinais somam 2 ou 4 pontos, até 10. <br />
              Abra os alertas para ver o motivo.
            </p>
          </div>
          <div>
            <span>03 / CONFIRME</span>
            <p>
              Confira solicitações por um canal conhecido. <br />
              Ausência de sinais não significa segurança.
            </p>
          </div>
        </section>
        <details className="validation">
          <summary>O que os testes mostram — versão 3.1</summary>
          <p>A versão atual não atingiu o critério mínimo definido para detecção de ataques reais. Nenhum resultado certifica segurança.</p>
          <ul>
            <li>8 ataques reais novos: 3 sinalizados, 4 não sinalizados e 1 inconclusivo.</li>
            <li>6 legítimos reais novos: todos sem alerta.</li>
            <li>6 exemplos fictícios novos: 3 ataques sinalizados, 2 legítimos sem alerta e 1 falso alarme.</li>
          </ul>
          <p>Os 8 ataques e os 3 falsos alarmes anteriores foram corrigidos. Nos 20 inéditos, houve 14 resultados corretos, igual à versão anterior: um falso alarme a menos, mas um ataque sinalizado a menos. Corrigir exemplos conhecidos não comprova eficácia em mensagens novas.</p>
          <p>Seleção pequena, com ataques escolhidos manualmente e controles reais históricos. Os exemplos fictícios foram criados por quem conhece as regras. Vinte mensagens não atendem ao tamanho mínimo da avaliação de confiabilidade. Regras congeladas antes da pontuação; resultados preservados no GitHub.</p>
        </details>
        <footer>
          <span>Phishing Analyzer · Projeto educacional</span>
          <p>
            Não valida SPF/DKIM/DMARC ou reputação de links. Inspeção limitada
            de PDFs.
          </p>
        </footer>
      </main>
    </>
  );
}

createRoot(document.getElementById("root")).render(<App />);
