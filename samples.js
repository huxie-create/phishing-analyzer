// Exemplos fictícios para experimentar a ferramenta.
export const suspicious = `From: Equipe de TI <notificacoes@empresa-exemplo.example>
Reply-To: atendimento@empresa-exemplo-support.example
Subject: URGENTE - sua conta será bloqueada
Authentication-Results: mx.empresa-exemplo.example; spf=fail; dkim=none; dmarc=fail
Content-Type: text/plain; charset=utf-8

Olá,
Para evitar o bloqueio em 24 horas, confirme seus dados imediatamente:
https://login-empresa-exemplo-support.example/validar
Anexo: atualizacao_seguranca.zip
Para confirmar sua identidade, informe sua senha atual no portal.`;

export const ordinary = `From: Suporte <suporte@empresa-exemplo.example>
Reply-To: suporte@empresa-exemplo.example
Subject: Atualização do chamado 12345
Authentication-Results: mx.empresa-exemplo.example; spf=pass; dkim=pass; dmarc=pass
Content-Type: text/plain; charset=utf-8

Olá,
Seu chamado foi atualizado pela equipe de suporte.
Consulte o status no portal que você já utiliza.
Atenciosamente,
Equipe de suporte.`;
