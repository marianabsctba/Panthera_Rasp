// Cabeçalho Mach-O (executável iOS): PIE, cifra da loja e bibliotecas carregadas.

const CPU_ARM64 = 0x0100000c;

function le32(b, o) { return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0; }
function be32(b, o) { return ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0; }

export function lerMacho(b) {
  let base = 0;
  const magiaBe = be32(b, 0);
  if (magiaBe === 0xcafebabe || magiaBe === 0xcafebabf) {
    const n = be32(b, 4);
    const largo = magiaBe === 0xcafebabf;
    const passo = largo ? 32 : 20;
    let escolhido = null;
    for (let i = 0; i < n; i++) {
      const p = 8 + i * passo;
      const cpu = be32(b, p);
      const off = largo ? be32(b, p + 8) * 2 ** 32 + be32(b, p + 12) : be32(b, p + 8);
      if (!escolhido || cpu === CPU_ARM64) escolhido = off;
      if (cpu === CPU_ARM64) break;
    }
    base = escolhido ?? 0;
  }
  const magia = le32(b, base);
  if (magia !== 0xfeedfacf && magia !== 0xfeedface) return null;
  const bits64 = magia === 0xfeedfacf;
  const ncmds = le32(b, base + 16);
  const flags = le32(b, base + 24);
  let p = base + (bits64 ? 32 : 28);
  let cifrado = null;
  const bibliotecas = [];
  for (let i = 0; i < ncmds && p + 8 <= b.length; i++) {
    const cmd = le32(b, p);
    const tam = le32(b, p + 4);
    if (cmd === 0x2c || cmd === 0x21) cifrado = le32(b, p + 16) !== 0;
    if (cmd === 0x0c || cmd === 0x80000018 || cmd === 0x18 || cmd === 0x8000001f) {
      const off = le32(b, p + 8);
      let f = p + off;
      while (f < p + tam && b[f] !== 0) f++;
      bibliotecas.push(new TextDecoder().decode(b.subarray(p + off, f)));
    }
    if (tam < 8) break;
    p += tam;
  }
  return { pie: (flags & 0x200000) !== 0, cifrado, bibliotecas };
}
