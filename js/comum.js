// Peças usadas pela leitura de Android e de iOS.

export const SEGREDOS = [
  { tipo: 'AWS', re: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g },
  { tipo: 'chave privada', re: /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/g },
  { tipo: 'Stripe', re: /\b(?:sk|rk)_live_[0-9a-zA-Z]{20,}/g },
  { tipo: 'Slack', re: /\bxox[baprs]-[0-9A-Za-z-]{10,}/g },
  { tipo: 'GitHub', re: /\bgh[pousr]_[0-9A-Za-z]{36}\b/g },
  { tipo: 'Google API', re: /\bAIza[0-9A-Za-z_-]{35}\b/g },
];

export function mascarar(s) {
  if (s.startsWith('-----')) return s;
  return s.length <= 10 ? s.slice(0, 3) + '…' : s.slice(0, 6) + '…' + s.slice(-2);
}

// Junta segredos achados num mapa tipo -> Set de valores.
export function procurarSegredos(texto, achados) {
  for (const { tipo, re } of SEGREDOS) {
    re.lastIndex = 0;
    for (const m of texto.matchAll(re)) {
      if (!achados.has(tipo)) achados.set(tipo, new Set());
      const s = achados.get(tipo);
      if (s.size < 20) s.add(m[0]);
    }
  }
}

const HOSTS_IGNORADOS = /(^|\.)(google\.com|googleapis\.com|gstatic\.com|android\.com|w3\.org|apache\.org|xmlpull\.org|schemas\.android\.com|apple\.com|facebook\.com|fb\.com|github\.com|example\.(com|org)|localhost|firebaseio\.com|crashlytics\.com|googlesyndication\.com|doubleclick\.net|app-measurement\.com|youtube\.com|mozilla\.org|jquery\.com|reactjs\.org|flutter\.dev|ietf\.org|sentry\.io|cloudflare\.com|openssl\.org|digicert\.com|symantec\.com|verisign\.com|globalsign\.com|letsencrypt\.org|sectigo\.com|amazontrust\.com|ocsp\.|crl\.)/;

export function procurarHosts(texto, contagem) {
  for (const m of texto.matchAll(/https:\/\/([a-z0-9][a-z0-9.-]*\.[a-z]{2,})(?=[/:"'\s?]|$)/gi)) {
    const h = m[1].toLowerCase();
    if (HOSTS_IGNORADOS.test(h)) continue;
    contagem.set(h, (contagem.get(h) || 0) + 1);
  }
}

export function principaisHosts(contagem, n = 5) {
  return [...contagem.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([h]) => h);
}

export function tamanhoLegivel(n) {
  if (n >= 1024 * 1024) return (n / 1024 / 1024).toFixed(1) + ' MB';
  if (n >= 1024) return Math.round(n / 1024) + ' KB';
  return n + ' B';
}

// Achado de segredo a partir do mapa tipo -> valores.
export function achadoSegredo(mapa) {
  if (!mapa.size) return null;
  const tipos = [...mapa.keys()];
  const valores = [...mapa.values()].flatMap((s) => [...s]);
  const soGoogle = tipos.length === 1 && tipos[0] === 'Google API';
  return {
    id: 'segredo',
    grav: soGoogle ? 'baixa' : 'alta',
    p: { qtd: valores.length, tipos: tipos.join(', ') },
    evid: valores.slice(0, 5).map(mascarar),
  };
}

export const MAGIA_HERMES = [0xc6, 0x1f, 0xbc, 0x03, 0xc1, 0x03, 0x19, 0x1f];

export function ehHermes(b) {
  return MAGIA_HERMES.every((x, i) => b[i] === x);
}
