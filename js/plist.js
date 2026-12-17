// Property list do iOS: binária (bplist00) e XML.

const utf8 = new TextDecoder('utf-8');

function inteiro(b, o, n) {
  let v = 0;
  for (let i = 0; i < n; i++) v = v * 256 + b[o + i];
  return v;
}

function lerBinaria(b) {
  const t = b.length - 32;
  const tamOff = b[t + 6];
  const tamRef = b[t + 7];
  const qtd = inteiro(b, t + 8, 8);
  const topo = inteiro(b, t + 16, 8);
  const tabela = inteiro(b, t + 24, 8);
  const offs = Array.from({ length: qtd }, (_, i) => inteiro(b, tabela + i * tamOff, tamOff));
  const vistos = new Set();

  function objeto(i) {
    if (vistos.has(i)) return null;
    let p = offs[i];
    const m = b[p];
    const alto = m >> 4;
    let baixo = m & 0x0f;
    p++;
    const tamanho = () => {
      if (baixo !== 0x0f) return baixo;
      const n = 1 << (b[p] & 0x0f);
      const v = inteiro(b, p + 1, n);
      p += 1 + n;
      return v;
    };
    switch (alto) {
      case 0x0: return m === 0x09 ? true : m === 0x08 ? false : null;
      case 0x1: return inteiro(b, p, 1 << baixo);
      case 0x2: {
        const dv = new DataView(b.buffer, b.byteOffset + p, 1 << baixo);
        return baixo === 3 ? dv.getFloat64(0) : dv.getFloat32(0);
      }
      case 0x3: return new DataView(b.buffer, b.byteOffset + p, 8).getFloat64(0);
      case 0x4: { const n = tamanho(); return b.subarray(p, p + n); }
      case 0x5: { const n = tamanho(); return String.fromCharCode(...b.subarray(p, p + n)); }
      case 0x6: {
        const n = tamanho();
        let s = '';
        for (let k = 0; k < n; k++) s += String.fromCharCode((b[p + k * 2] << 8) | b[p + k * 2 + 1]);
        return s;
      }
      case 0x8: return inteiro(b, p, baixo + 1);
      case 0xa: {
        const n = tamanho();
        vistos.add(i);
        const r = Array.from({ length: n }, (_, k) => objeto(inteiro(b, p + k * tamRef, tamRef)));
        vistos.delete(i);
        return r;
      }
      case 0xd: {
        const n = tamanho();
        vistos.add(i);
        const r = {};
        for (let k = 0; k < n; k++) {
          const chave = objeto(inteiro(b, p + k * tamRef, tamRef));
          r[chave] = objeto(inteiro(b, p + (n + k) * tamRef, tamRef));
        }
        vistos.delete(i);
        return r;
      }
      default: return null;
    }
  }
  return objeto(topo);
}

function desescapar(s) {
  return s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
}

function lerXml(texto) {
  const tokens = texto.replace(/<\?[\s\S]*?\?>|<!--[\s\S]*?-->|<!DOCTYPE[\s\S]*?>/g, '').match(/<[^>]+>|[^<]+/g) || [];
  let i = 0;
  const proximo = () => {
    while (i < tokens.length && !tokens[i].startsWith('<')) i++;
    return tokens[i++];
  };
  const conteudo = () => {
    let s = '';
    while (i < tokens.length && !tokens[i].startsWith('</')) s += tokens[i++];
    i++;
    return desescapar(s.trim());
  };
  function valor(tag) {
    const nome = tag.replace(/[<>/]/g, '').trim().split(/\s/)[0];
    if (tag.endsWith('/>')) {
      if (nome === 'true') return true;
      if (nome === 'false') return false;
      if (nome === 'dict') return {};
      if (nome === 'array') return [];
      return '';
    }
    if (nome === 'dict') {
      const r = {};
      for (;;) {
        const t = proximo();
        if (!t || t === '</dict>') return r;
        if (t === '<key>') { const k = conteudo(); r[k] = valor(proximo()); }
      }
    }
    if (nome === 'array') {
      const r = [];
      for (;;) {
        const t = proximo();
        if (!t || t === '</array>') return r;
        r.push(valor(t));
      }
    }
    if (nome === 'plist') { const v = valor(proximo()); proximo(); return v; }
    const s = conteudo();
    if (nome === 'integer') return Number(s);
    if (nome === 'real') return Number(s);
    return s;
  }
  return valor(proximo());
}

export function lerPlist(b) {
  if (b.length > 40 && utf8.decode(b.subarray(0, 8)) === 'bplist00') return lerBinaria(b);
  return lerXml(utf8.decode(b));
}
