import { getDomain } from "tldts";
import { normalizeText } from "./content-signals.js";
import { positiveMatch } from "./intent-signals.js";

export const domainKey = (host) =>
  getDomain(host, { allowPrivateDomains: true }) || host.toLowerCase();

// Combina uma ordem de executar/atualizar software com destinos de outra organização.
// Não consulta reputação nem usa uma lista de marcas ou domínios maliciosos.
export function softwareSignals(body, senderDomain, navigationLinks) {
  const text = normalizeText(body);
  const action = positiveMatch(text,
    /\b(?:download|install|update|upgrade|run|use|baixe|instale|atualize|execute)\b[^.!?]{0,100}\b(?:app|application|software|firmware|browser|extension|webscan|scan|security update|version checker|aplicativo|programa|navegador|extensao|atualizacao)\b/,
  );
  if (!action || !senderDomain) return null;
  const external = new Set();
  for (const value of navigationLinks) {
    try {
      const url = new URL(value);
      if (
        /^https?:$/.test(url.protocol) &&
        domainKey(url.hostname) !== domainKey(senderDomain)
      )
        external.add(url.hostname);
    } catch {
      /* Um endereço inválido não é usado na comparação. */
    }
  }
  return external.size ? {
    action, hosts: [...external],
    deceptiveHost: [...external].some(host => host.includes(senderDomain + ".")),
    securityScan: /\b(?:webscan|security scan|scan (?:your |the )?(?:device|computer|browser))\b/.test(text),
  } : null;
}
