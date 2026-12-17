// Leitor de ZIP (APK, AAB e IPA são ZIP) que lê só as partes necessárias do arquivo.
// Funciona com File/Blob no navegador e com Blob no Node.

const LIMITE_ENTRADA = 256 * 1024 * 1024;

async function fatia(blob, inicio, fim) {
  return new Uint8Array(await blob.slice(inicio, fim).arrayBuffer());
}

function u16(b, o) { return b[o] | (b[o + 1] << 8); }
function u32(b, o) { return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0; }
function u64(b, o) { return u32(b, o) + u32(b, o + 4) * 2 ** 32; }

const utf8 = new TextDecoder('utf-8');

export async function abrirZip(blob) {
  const tamanho = blob.size;
  if (tamanho < 22) throw new Error('zip-invalido');
  const cauda = Math.min(tamanho, 65557 + 22);
  const fim = await fatia(blob, tamanho - cauda, tamanho);
  let p = -1;
  for (let i = fim.length - 22; i >= 0; i--) {
    if (fim[i] === 0x50 && fim[i + 1] === 0x4b && fim[i + 2] === 0x05 && fim[i + 3] === 0x06) { p = i; break; }
  }
  if (p < 0) throw new Error('zip-invalido');
  let total = u16(fim, p + 10);
  let tamDir = u32(fim, p + 12);
  let offDir = u32(fim, p + 16);

  // ZIP64
  if (offDir === 0xffffffff || total === 0xffff) {
    const loc = p - 20;
    if (loc >= 0 && u32(fim, loc) === 0x07064b50) {
      const off64 = u64(fim, loc + 8);
      const r = await fatia(blob, off64, off64 + 56);
      if (u32(r, 0) === 0x06064b50) {
        total = u64(r, 32);
        tamDir = u64(r, 40);
        offDir = u64(r, 48);
      }
    }
  }

  const dir = await fatia(blob, offDir, offDir + tamDir);
  const entradas = [];
  let o = 0;
  for (let i = 0; i < total && o + 46 <= dir.length; i++) {
    if (u32(dir, o) !== 0x02014b50) break;
    const metodo = u16(dir, o + 10);
    let comp = u32(dir, o + 20);
    let tam = u32(dir, o + 24);
    const n = u16(dir, o + 28);
    const m = u16(dir, o + 30);
    const k = u16(dir, o + 32);
    let local = u32(dir, o + 42);
    const nome = utf8.decode(dir.subarray(o + 46, o + 46 + n));
    // campo extra ZIP64
    let e = o + 46 + n;
    const fimExtra = e + m;
    while (e + 4 <= fimExtra) {
      const id = u16(dir, e);
      const len = u16(dir, e + 2);
      if (id === 0x0001) {
        let q = e + 4;
        if (tam === 0xffffffff) { tam = u64(dir, q); q += 8; }
        if (comp === 0xffffffff) { comp = u64(dir, q); q += 8; }
        if (local === 0xffffffff) { local = u64(dir, q); }
      }
      e += 4 + len;
    }
    entradas.push({ nome, metodo, comp, tam, local });
    o += 46 + n + m + k;
  }

  // Bloco de assinatura APK v2/v3: fica logo antes do diretório central.
  let blocoAssinatura = false;
  if (offDir >= 24) {
    const m = await fatia(blob, offDir - 16, offDir);
    blocoAssinatura = utf8.decode(m) === 'APK Sig Block 42';
  }

  const porNome = new Map(entradas.map((x) => [x.nome, x]));

  async function ler(entrada) {
    const ent = typeof entrada === 'string' ? porNome.get(entrada) : entrada;
    if (!ent) return null;
    if (ent.tam > LIMITE_ENTRADA) throw new Error('entrada-grande');
    const cab = await fatia(blob, ent.local, ent.local + 30);
    if (u32(cab, 0) !== 0x04034b50) throw new Error('zip-invalido');
    const inicio = ent.local + 30 + u16(cab, 26) + u16(cab, 28);
    const dados = await fatia(blob, inicio, inicio + ent.comp);
    if (ent.metodo === 0) return dados;
    if (ent.metodo !== 8) throw new Error('zip-metodo');
    const fluxo = new Blob([dados]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(fluxo).arrayBuffer());
  }

  return { entradas, porNome, ler, blocoAssinatura, tamanho };
}
