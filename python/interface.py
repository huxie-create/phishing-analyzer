import re
import tkinter as tk
from email.utils import parseaddr
from tkinter import messagebox
from tkinter.scrolledtext import ScrolledText

from analisar_phishing import (
    classificar_risco,
    calcular_pontuacao,
    encontrar_links,
    extrair_dominio,
)


# Analisa o texto colado na interface e devolve os resultados.
def analisar_texto(texto):
    texto_minusculo = texto.lower()
    evidencias = []

    links = encontrar_links(texto)

    remetente_match = re.search(
        r"^(?:From|De):\s*(.+)$",
        texto,
        re.MULTILINE | re.IGNORECASE
    )

    reply_to_match = re.search(
        r"^Reply-To:\s*(.+)$",
        texto,
        re.MULTILINE | re.IGNORECASE
    )

    remetente = remetente_match.group(1).strip() if remetente_match else ""
    reply_to = reply_to_match.group(1).strip() if reply_to_match else ""

    remetente_email = parseaddr(remetente)[1]
    reply_to_email = parseaddr(reply_to)[1]

    dominio_remetente = (
        extrair_dominio(remetente_email)
        if remetente_email
        else ""
    )

    dominio_reply_to = (
        extrair_dominio(reply_to_email)
        if reply_to_email
        else ""
    )

    if dominio_remetente and dominio_reply_to:
        if dominio_remetente != dominio_reply_to:
            evidencias.append(
                (
                    "Domínios divergentes",
                    "O Reply-To usa um domínio diferente do remetente."
                )
            )

    palavras_de_urgencia = [
        "urgente",
        "bloqueada",
        "imediatamente",
        "24 horas"
    ]

    sinais_urgencia = [
        palavra
        for palavra in palavras_de_urgencia
        if palavra in texto_minusculo
    ]

    if sinais_urgencia:
        evidencias.append(
            (
                "Linguagem de urgência",
                f"Expressões encontradas: {', '.join(sinais_urgencia)}."
            )
        )

    palavras_de_credenciais = [
        "senha",
        "password",
        "credenciais",
        "confirme seus dados",
        "informe sua senha"
    ]

    pedidos_de_credenciais = [
        palavra
        for palavra in palavras_de_credenciais
        if palavra in texto_minusculo
    ]

    if pedidos_de_credenciais:
        evidencias.append(
            (
                "Solicitação de credenciais",
                "A mensagem pede ou sugere o fornecimento de dados de acesso."
            )
        )

    autenticacao = re.search(
        r"^Authentication-Results:\s*(.+)$",
        texto,
        re.MULTILINE | re.IGNORECASE
    )

    falhas_autenticacao = []

    if autenticacao:
        resultado_autenticacao = autenticacao.group(1).lower()

        for mecanismo in [
            "spf=fail",
            "dkim=none",
            "dkim=fail",
            "dmarc=fail"
        ]:
            if mecanismo in resultado_autenticacao:
                falhas_autenticacao.append(mecanismo)

    if falhas_autenticacao:
        evidencias.append(
            (
                "Falha de autenticação",
                f"Resultados encontrados: {', '.join(falhas_autenticacao)}."
            )
        )

    anexos = re.findall(
        r"^Anexo:\s*(.+)$",
        texto,
        re.MULTILINE | re.IGNORECASE
    )

    extensoes_suspeitas = [
        ".zip",
        ".rar",
        ".exe",
        ".js",
        ".vbs",
        ".docm"
    ]

    anexo_suspeito = any(
        anexo.lower().strip().endswith(extensao)
        for anexo in anexos
        for extensao in extensoes_suspeitas
    )

    if anexo_suspeito:
        evidencias.append(
            (
                "Anexo potencialmente perigoso",
                "O anexo possui uma extensão que pode esconder ou executar conteúdo."
            )
        )

    pontuacao = calcular_pontuacao(
        dominio_remetente,
        dominio_reply_to,
        sinais_urgencia,
        pedidos_de_credenciais,
        falhas_autenticacao,
        anexo_suspeito
    )

    return {
        "pontuacao": pontuacao,
        "classificacao": classificar_risco(pontuacao),
        "links": links,
        "remetente": remetente,
        "reply_to": reply_to,
        "anexos": anexos,
        "evidencias": evidencias,
    }


# Cria a janela da aplicação.
def iniciar_interface():
    janela = tk.Tk()
    janela.title("Analisador de Phishing")
    janela.geometry("900x700")

    titulo = tk.Label(
        janela,
        text="Analisador de Phishing",
        font=("Segoe UI", 18, "bold")
    )
    titulo.pack(pady=(15, 5))

    instrucoes = tk.Label(
        janela,
        text="Cole abaixo o conteúdo de um e-mail fictício ou autorizado.",
        font=("Segoe UI", 10)
    )
    instrucoes.pack(pady=(0, 8))

    entrada = ScrolledText(janela, height=14, wrap=tk.WORD)
    entrada.pack(fill=tk.BOTH, expand=True, padx=20, pady=5)

    status = tk.Label(
        janela,
        text="Aguardando análise",
        font=("Segoe UI", 12, "bold")
    )
    status.pack(pady=8)

    saida = ScrolledText(janela, height=14, wrap=tk.WORD, state=tk.DISABLED)
    saida.pack(fill=tk.BOTH, expand=True, padx=20, pady=5)

    def limpar_saida():
        saida.config(state=tk.NORMAL)
        saida.delete("1.0", tk.END)
        saida.config(state=tk.DISABLED)
        status.config(text="Aguardando análise", fg="black")

    def executar_analise():
        texto = entrada.get("1.0", tk.END).strip()

        if not texto:
            messagebox.showwarning(
                "Nenhum e-mail",
                "Cole o conteúdo de um e-mail antes de analisar."
            )
            return

        resultado = analisar_texto(texto)

        if resultado["classificacao"] == "ALTO RISCO":
            cor = "#b00020"
        elif resultado["classificacao"] == "MÉDIO RISCO":
            cor = "#b36b00"
        else:
            cor = "#087f23"

        status.config(
            text=(
                f"{resultado['classificacao']} — "
                f"{resultado['pontuacao']} pontos"
            ),
            fg=cor
        )

        linhas = [
            f"Classificação: {resultado['classificacao']}",
            f"Pontuação: {resultado['pontuacao']}",
            "",
            f"Remetente: {resultado['remetente'] or 'não encontrado'}",
            f"Reply-To: {resultado['reply_to'] or 'não encontrado'}",
            f"Links encontrados: {len(resultado['links'])}",
            f"Anexos encontrados: {len(resultado['anexos'])}",
            "",
            "Evidências:"
        ]

        if resultado["evidencias"]:
            for titulo_evidencia, motivo in resultado["evidencias"]:
                linhas.append(f"- {titulo_evidencia}: {motivo}")
        else:
            linhas.append("- Nenhuma evidência suspeita encontrada.")

        saida.config(state=tk.NORMAL)
        saida.delete("1.0", tk.END)
        saida.insert(tk.END, "\n".join(linhas))
        saida.config(state=tk.DISABLED)

    botoes = tk.Frame(janela)
    botoes.pack(pady=10)

    tk.Button(
        botoes,
        text="Analisar",
        command=executar_analise,
        width=14
    ).pack(side=tk.LEFT, padx=5)

    tk.Button(
        botoes,
        text="Limpar",
        command=limpar_saida,
        width=14
    ).pack(side=tk.LEFT, padx=5)

    janela.mainloop()


if __name__ == "__main__":
    iniciar_interface()
