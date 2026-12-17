// XML do Android: binário (AXML, dentro do APK) e protobuf (aapt2, dentro do AAB).
// As duas funções devolvem a mesma árvore: { nome, attrs: { nome: valor }, filhos: [] }.

// Atributos do pacote android cujo nome pode vir apagado; o ID resolve.
const IDS = {
  0x01010003: 'name', 0x01010006: 'permission', 0x0101000f: 'debuggable', 0x01010010: 'exported',
  0x0101020c: 'minSdkVersion', 0x01010270: 'targetSdkVersion', 0x01010272: 'testOnly',
  0x01010280: 'allowBackup', 0x010104ea: 'extractNativeLibs', 0x010104ec: 'usesCleartextTraffic',
  0x01010527: 'networkSecurityConfig', 0x0101021b: 'versionCode', 0x0101021c: 'versionName',
  0x01010473: 'fullBackupContent', 0x01010024: 'value',
};

const u16 = (b, o) => b[o] | (b[o + 1] << 8);
const u32 = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
const utf8 = new TextDecoder('utf-8');
const utf16 = new TextDecoder('utf-16le');

export function ehAxml(b) {
  return b && b.length > 8 && u16(b, 0) === 0x0003;
}

function lerPool(b, ini) {
  const cabecalho = u16(b, ini + 2);
  const qtd = u32(b, ini + 8);
  const flags = u32(b, ini + 16);
  const inicioStr = u32(b, ini + 20);
  const ehUtf8 = (flags & 0x100) !== 0;
  const lista = new Array(qtd);
  for (let i = 0; i < qtd; i++) {
    let p = ini + inicioStr + u32(b, ini + cabecalho + i * 4);
    try {
      if (ehUtf8) {
        let n = b[p++];
        if (n & 0x80) p++;
        n = b[p++];
        if (n & 0x80) n = ((n & 0x7f) << 8) | b[p++];
        lista[i] = utf8.decode(b.subarray(p, p + n));
      } else {
        let n = u16(b, p); p += 2;
        if (n & 0x8000) { n = ((n & 0x7fff) << 16) | u16(b, p); p += 2; }
        lista[i] = utf16.decode(b.subarray(p, p + n * 2));
      }
    } catch {
      lista[i] = '';
    }
  }
  return lista;
}

export function lerAxml(b) {
  if (!ehAxml(b)) throw new Error('axml-invalido');
  let pool = [];
  let mapa = [];
  const raiz = { nome: '#raiz', attrs: {}, filhos: [] };
  const pilha = [raiz];
  let o = u16(b, 2);
  while (o + 8 <= b.length) {
    const tipo = u16(b, o);
    const tam = u32(b, o + 4);
    if (tam < 8) break;
    if (tipo === 0x0001) pool = lerPool(b, o);
    else if (tipo === 0x0180) {
      const n = (tam - u16(b, o + 2)) / 4;
      mapa = Array.from({ length: n }, (_, i) => u32(b, o + u16(b, o + 2) + i * 4));
    } else if (tipo === 0x0102) {
      const ext = o + 16;
      const nome = pool[u32(b, ext + 4)] ?? '';
      const inicioAttr = u16(b, ext + 8);
      const tamAttr = u16(b, ext + 10) || 20;
      const qtd = u16(b, ext + 12);
      const no = { nome, attrs: {}, filhos: [] };
      for (let i = 0; i < qtd; i++) {
        const a = ext + inicioAttr + i * tamAttr;
        const iNome = u32(b, a + 4);
        let an = pool[iNome] || '';
        if (mapa[iNome] && IDS[mapa[iNome]]) an = IDS[mapa[iNome]];
        if (!an) continue;
        const bruto = u32(b, a + 8);
        const tipoDado = b[a + 15];
        const dado = u32(b, a + 16);
        let v;
        if (tipoDado === 0x03) v = pool[bruto] ?? '';
        else if (tipoDado === 0x12) v = dado !== 0;
        else if (tipoDado === 0x10 || tipoDado === 0x11) v = dado | 0;
        else if (tipoDado === 0x01) v = '@' + dado.toString(16);
        else v = bruto !== 0xffffffff ? (pool[bruto] ?? dado) : dado;
        no.attrs[an] = v;
      }
      pilha[pilha.length - 1].filhos.push(no);
      pilha.push(no);
    } else if (tipo === 0x0103) {
      if (pilha.length > 1) pilha.pop();
    } else if (tipo === 0x0104) {
      const txt = (pool[u32(b, o + 16)] ?? '').trim();
      if (txt) pilha[pilha.length - 1].attrs['#texto'] = txt;
    }
    o += tam;
  }
  return raiz.filhos[0] || raiz;
}

// --- protobuf (aapt2 XmlNode) ---

function campos(b, ini = 0, fim = b.length) {
  const lista = [];
  let p = ini;
  const varint = () => {
    let r = 0, m = 1, x;
    do { x = b[p++]; r += (x & 0x7f) * m; m *= 128; } while (x & 0x80 && p < fim);
    return r;
  };
  while (p < fim) {
    const chave = varint();
    const num = Math.floor(chave / 8);
    const tipo = chave & 7;
    if (tipo === 0) lista.push({ num, v: varint() });
    else if (tipo === 2) { const n = varint(); lista.push({ num, ini: p, fim: p + n }); p += n; }
    else if (tipo === 5) { lista.push({ num, v: u32(b, p) }); p += 4; }
    else if (tipo === 1) { p += 8; }
    else break;
  }
  return lista;
}

function texto(b, c) { return utf8.decode(b.subarray(c.ini, c.fim)); }

function itemProto(b, c) {
  for (const f of campos(b, c.ini, c.fim)) {
    if (f.num === 7 && f.ini !== undefined) {
      for (const g of campos(b, f.ini, f.fim)) {
        if (g.num === 8) return g.v !== 0;
        if (g.num === 6 || g.num === 7) return g.v | 0;
      }
    }
    if (f.num === 1 && f.ini !== undefined) {
      for (const g of campos(b, f.ini, f.fim)) if (g.num === 3 && g.ini !== undefined) return '@' + texto(b, g);
    }
  }
  return undefined;
}

function elementoProto(b, ini, fim) {
  const no = { nome: '', attrs: {}, filhos: [] };
  for (const f of campos(b, ini, fim)) {
    if (f.num === 3 && f.ini !== undefined) no.nome = texto(b, f);
    else if (f.num === 4 && f.ini !== undefined) {
      let nome = '', valor = '', id = 0, item;
      for (const g of campos(b, f.ini, f.fim)) {
        if (g.num === 2 && g.ini !== undefined) nome = texto(b, g);
        else if (g.num === 3 && g.ini !== undefined) valor = texto(b, g);
        else if (g.num === 5) id = g.v;
        else if (g.num === 6 && g.ini !== undefined) item = itemProto(b, g);
      }
      if (!nome && IDS[id]) nome = IDS[id];
      if (!nome) continue;
      let v = valor;
      if (valor === 'true') v = true;
      else if (valor === 'false') v = false;
      else if (valor === '' && item !== undefined) v = item;
      else if (/^-?\d+$/.test(valor)) v = Number(valor);
      no.attrs[nome] = v;
    } else if (f.num === 5 && f.ini !== undefined) {
      for (const g of campos(b, f.ini, f.fim)) {
        if (g.num === 1 && g.ini !== undefined) no.filhos.push(elementoProto(b, g.ini, g.fim));
        else if (g.num === 2 && g.ini !== undefined && texto(b, g).trim()) no.attrs['#texto'] = texto(b, g).trim();
      }
    }
  }
  return no;
}

export function lerXmlProto(b) {
  for (const f of campos(b)) {
    if (f.num === 1 && f.ini !== undefined) return elementoProto(b, f.ini, f.fim);
  }
  throw new Error('xml-proto-invalido');
}

export function lerXmlAndroid(b) {
  return ehAxml(b) ? lerAxml(b) : lerXmlProto(b);
}

// Percorre a árvore.
export function* todos(no) {
  yield no;
  for (const f of no.filhos) yield* todos(f);
}
