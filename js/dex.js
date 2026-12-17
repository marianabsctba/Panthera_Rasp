// Lê a tabela de textos e de tipos de um arquivo DEX (bytecode Android).

const u32 = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
const utf8 = new TextDecoder('utf-8');

export function ehDex(b) {
  return b && b.length > 0x70 && b[0] === 0x64 && b[1] === 0x65 && b[2] === 0x78 && b[3] === 0x0a;
}

export function lerDex(b) {
  if (!ehDex(b)) throw new Error('dex-invalido');
  const qtdStr = u32(b, 0x38);
  const offStr = u32(b, 0x3c);
  const qtdTipos = u32(b, 0x40);
  const offTipos = u32(b, 0x44);
  const textos = new Array(qtdStr);
  for (let i = 0; i < qtdStr; i++) {
    let p = u32(b, offStr + i * 4);
    // uleb128 com o tamanho em UTF-16, que não usamos
    while (b[p++] & 0x80 && p < b.length);
    let f = p;
    while (f < b.length && b[f] !== 0) f++;
    textos[i] = utf8.decode(b.subarray(p, f));
  }
  const tipos = new Array(qtdTipos);
  for (let i = 0; i < qtdTipos; i++) tipos[i] = textos[u32(b, offTipos + i * 4)] ?? '';
  return { textos, tipos };
}
