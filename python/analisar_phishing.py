import re
import sys
from datetime import datetime
from pathlib import Path
from email import policy
from email.parser import BytesParser


# Encontra todos os links presentes no texto.
def encontrar_links(texto):
    return re.findall(r"https?://[^\s]+", texto)


# Extrai os campos De e Reply-To do e-mail.
def extrair_cabecalhos(texto):
    remetente = re.search(r"^De:\s*(.+)$", texto, re.MULTILINE)
    reply_to = re.search(r"^Reply-To:\s*(.+)$", texto, re.MULTILINE)
    return remetente, reply_to


# Retorna somente o domínio de um endereço de e-mail.
def extrair_dominio(endereco):
    return endereco.split("@")[-1].lower()


# Soma pontos para cada sinal suspeito encontrado.
def calcular_pontuacao(
    dominio_remetente,
    dominio_reply_to,
    sinais_encontrados,
    pedidos_de_credenciais,
    falhas_autenticacao,
    anexo_suspeito
):
    pontuacao = 0

    if dominio_remetente and dominio_reply_to:
        if dominio_remetente != dominio_reply_to:
            pontuacao += 2

    if sinais_encontrados:
        pontuacao += 2

    if pedidos_de_credenciais:
        pontuacao += 2

    if falhas_autenticacao:
        pontuacao += 2

    if anexo_suspeito:
        pontuacao += 2

    return pontuacao


# Transforma a pontuação em uma classificação de risco.
def classificar_risco(pontuacao):
    if pontuacao >= 6:
        return "ALTO RISCO"
    elif pontuacao >= 3:
        return "MÉDIO RISCO"
    else:
        return "BAIXO RISCO"


# Lê arquivos .txt e também mensagens reais no formato .eml.
def ler_email(caminho):
    if caminho.suffix.lower() == ".eml":
        mensagem = BytesParser(
            policy=policy.default
        ).parsebytes(caminho.read_bytes())

        partes = [
            f"De: {mensagem.get('From', '')}",
            f"Reply-To: {mensagem.get('Reply-To', '')}",
            f"Assunto: {mensagem.get('Subject', '')}",
            f"Authentication-Results: {mensagem.get('Authentication-Results', '')}"
        ]

        if mensagem.is_multipart():
            for parte in mensagem.walk():
                if parte.get_content_type() == "text/plain":
                    partes.append(parte.get_content().strip())

                if parte.get_filename():
                    nome_anexo = parte.get_filename().strip()
                    partes.append(f"Anexo: {nome_anexo}")
        else:
            partes.append(mensagem.get_content().strip())

        return "\n".join(partes).replace("\r", "")

    return caminho.read_text(encoding="utf-8")


# Executa a análise completa do arquivo informado.
def main():
    # Usa o arquivo passado no terminal ou o exemplo padrão.
    if len(sys.argv) > 1:
        nome_arquivo = sys.argv[1]
    else:
        nome_arquivo = "email_ficticio.txt"

    arquivo = Path(nome_arquivo)

    if not arquivo.exists():
        print(f"Erro: o arquivo {arquivo} não foi encontrado.")
        raise SystemExit

    texto = ler_email(arquivo)
    evidencias = []

    # 1. Encontrar links
    links = encontrar_links(texto)

    print("Links encontrados:")

    for link in links:
        print("-", link)

    # 2. Encontrar remetente e Reply-To
    remetente, reply_to = extrair_cabecalhos(texto)

    print("\nRemetente:")
    print(remetente.group(1) if remetente else "Não encontrado")

    print("\nReply-To:")
    print(reply_to.group(1) if reply_to else "Não encontrado")

    # 3. Comparar domínios
    dominio_remetente = ""
    dominio_reply_to = ""

    if remetente and reply_to:
        endereco_remetente = remetente.group(1)
        endereco_reply_to = reply_to.group(1)

        dominio_remetente = extrair_dominio(endereco_remetente)
        dominio_reply_to = extrair_dominio(endereco_reply_to)

        print("\nComparação de domínios:")
        print("Domínio do remetente:", dominio_remetente)
        print("Domínio do Reply-To:", dominio_reply_to)

        if dominio_remetente != dominio_reply_to:
            print("ALERTA: os domínios são diferentes!")
            evidencias.append(
                (
                    "Domínios divergentes",
                    "O domínio do Reply-To não coincide com o domínio do remetente."
                )
            )
        else:
            print("Os domínios são iguais.")

    # 4. Detectar linguagem de urgência
    texto_minusculo = texto.lower()

    palavras_de_urgencia = [
        "urgente",
        "bloqueada",
        "imediatamente",
        "24 horas"
    ]

    sinais_encontrados = []

    for palavra in palavras_de_urgencia:
        if palavra in texto_minusculo:
            sinais_encontrados.append(palavra)

    print("\nSinais de urgência:")

    for sinal in sinais_encontrados:
        print("-", sinal)

    if sinais_encontrados:
        print("ALERTA: linguagem de urgência encontrada!")
        evidencias.append(
            (
                "Linguagem de urgência",
                f"Foram encontradas as expressões: {', '.join(sinais_encontrados)}."
            )
        )
    else:
        print("Nenhum sinal de urgência encontrado.")

    # 5. Detectar pedidos de credenciais
    palavras_de_credenciais = [
        "senha",
        "password",
        "credenciais",
        "confirme seus dados",
        "informe sua senha"
    ]

    pedidos_de_credenciais = []

    for palavra in palavras_de_credenciais:
        if palavra in texto_minusculo:
            pedidos_de_credenciais.append(palavra)

    print("\nPedidos de credenciais:")

    for pedido in pedidos_de_credenciais:
        print("-", pedido)

    if pedidos_de_credenciais:
        print("ALERTA: o e-mail solicita dados de acesso!")
        evidencias.append(
            (
                "Solicitação de credenciais",
                "A mensagem pede ou sugere o fornecimento de dados de acesso."
            )
        )

    # 6. Analisar SPF, DKIM e DMARC
    autenticacao = re.search(
        r"^Authentication-Results:\s*(.+)$",
        texto,
        re.MULTILINE | re.IGNORECASE
    )

    falhas_autenticacao = []

    if autenticacao:
        resultado_autenticacao = autenticacao.group(1).lower()

        mecanismos = [
            "spf=fail",
            "dkim=none",
            "dkim=fail",
            "dmarc=fail"
        ]

        for mecanismo in mecanismos:
            if mecanismo in resultado_autenticacao:
                falhas_autenticacao.append(mecanismo)

    print("\nAutenticação do e-mail:")

    if falhas_autenticacao:
        for falha in falhas_autenticacao:
            print("-", falha)

        print("ALERTA: falha na autenticação do e-mail!")
        evidencias.append(
            (
                "Falha de autenticação",
                f"Foram encontrados: {', '.join(falhas_autenticacao)}."
            )
        )
    else:
        print("Nenhuma falha de autenticação encontrada.")

    # 7. Detectar anexos
    anexos = re.findall(
        r"^Anexo:\s*(.+)$",
        texto,
        re.MULTILINE | re.IGNORECASE
    )

    print("\nAnexos encontrados:")

    for anexo in anexos:
        print("-", anexo)

    extensoes_suspeitas = [
        ".zip",
        ".rar",
        ".exe",
        ".js",
        ".vbs",
        ".docm"
    ]

    anexo_suspeito = False

    for anexo in anexos:
        if any(
            anexo.lower().endswith(extensao)
            for extensao in extensoes_suspeitas
        ):
            anexo_suspeito = True
            print("ALERTA: anexo potencialmente perigoso encontrado!")

    if anexo_suspeito:
        evidencias.append(
            (
                "Anexo potencialmente perigoso",
                "O anexo usa uma extensão que pode esconder ou executar conteúdo."
            )
        )

    # 8. Calcular e classificar o risco
    # A função reúne todos os sinais e calcula a pontuação final.
    pontuacao = calcular_pontuacao(
        dominio_remetente,
        dominio_reply_to,
        sinais_encontrados,
        pedidos_de_credenciais,
        falhas_autenticacao,
        anexo_suspeito
    )

    classificacao = classificar_risco(pontuacao)

    print("\nPontuação de risco:", pontuacao)
    print("Classificação:", classificacao)

    # 9. Criar relatório
    # Salva os resultados em um arquivo Markdown.
    data_analise = datetime.now().strftime("%d/%m/%Y %H:%M")

    remetente_texto = remetente.group(1) if remetente else "Não encontrado"
    reply_to_texto = reply_to.group(1) if reply_to else "Não encontrado"

    evidencias_texto = "\n".join(
        f"- **{titulo}:** {motivo}"
        for titulo, motivo in evidencias
    ) or "- Nenhuma evidência suspeita encontrada."

    relatorio = f"""# Relatório de Análise de Phishing

## Resultado

- Data da análise: {data_analise}
- Arquivo analisado: {arquivo.name}
- Remetente: {remetente_texto}
- Reply-To: {reply_to_texto}
- Links encontrados: {", ".join(links) if links else "Nenhum"}
- Anexos encontrados: {", ".join(anexos) if anexos else "Nenhum"}
- Sinais de urgência: {", ".join(sinais_encontrados) if sinais_encontrados else "Nenhum"}
- Solicitações de credenciais: {", ".join(pedidos_de_credenciais) if pedidos_de_credenciais else "Nenhuma"}
- Falhas de autenticação: {", ".join(falhas_autenticacao) if falhas_autenticacao else "Nenhuma"}
- Pontuação: {pontuacao}
- Classificação: {classificacao}

## Evidências

{evidencias_texto}

## Conclusão

O e-mail apresenta sinais compatíveis com uma tentativa de phishing.

## Recomendações

- Não clicar nos links.
- Não abrir os anexos.
- Não fornecer senhas ou credenciais.
- Confirmar a solicitação por um canal oficial.
- Encaminhar a mensagem para a equipe de segurança.
"""

    if len(sys.argv) > 1:
        caminho_relatorio = Path(f"relatorio_{arquivo.stem}.md")
    else:
        caminho_relatorio = Path("relatorio.md")

    caminho_relatorio.write_text(relatorio, encoding="utf-8")

    print(f"\nRelatório criado: {caminho_relatorio}")


if __name__ == "__main__":
    main()
