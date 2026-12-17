// Fabrica pacotes de mentira (APK, AAB, IPA) para o exemplo e para os testes.
// Nada aqui vai para o navegador: só os bytes gerados.

import { deflateRawSync } from 'node:zlib';

// --- utilidades binárias ---

class Escritor {
  constructor() { this.partes = []; this.tam = 0; }
  bytes(b) { this.partes.push(Uint8Array.from(b)); this.tam += b.length; return this; }
  u8(v) { return this.bytes([v & 255]); }
  u16(v) { return this.bytes([v & 255, (v >> 8) & 255]); }
  u32(v) { return this.bytes([v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]); }
  u64(v) { this.u32(v % 2 ** 32); return this.u32(Math.floor(v / 2 ** 32)); }
  fim() {
    const r = new Uint8Array(this.tam);
    let o = 0;
    for (const p of this.partes) { r.set(p, o); o += p.length; }
    return r;
  }
}

const enc = new TextEncoder();

const TABELA_CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(b) {
  let c = 0xffffffff;
  for (const x of b) c = TABELA_CRC[(c ^ x) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

// --- ZIP ---

export function zip(arquivos, { blocoAssinatura = false } = {}) {
  const w = new Escritor();
  const centrais = [];
  for (const [nome, conteudo, comprimir = true] of arquivos) {
    const dados = typeof conteudo === 'string' ? enc.encode(conteudo) : conteudo;
    const comp = comprimir ? new Uint8Array(deflateRawSync(dados)) : dados;
    const n = enc.encode(nome);
    const crc = crc32(dados);
    const local = w.tam;
    w.u32(0x04034b50).u16(20).u16(0x0800).u16(comprimir ? 8 : 0).u16(0).u16(0).u32(crc).u32(comp.length).u32(dados.length).u16(n.length).u16(0).bytes(n).bytes(comp);
    centrais.push({ n, crc, comp: comp.length, tam: dados.length, local, metodo: comprimir ? 8 : 0 });
  }
  if (blocoAssinatura) {
    w.u64(24).u64(0).bytes(enc.encode('APK Sig Block 42'));
  }
  const inicio = w.tam;
  for (const c of centrais) {
    w.u32(0x02014b50).u16(20).u16(20).u16(0x0800).u16(c.metodo).u16(0).u16(0).u32(c.crc).u32(c.comp).u32(c.tam).u16(c.n.length).u16(0).u16(0).u16(0).u16(0).u32(0).u32(c.local).bytes(c.n);
  }
  const tamDir = w.tam - inicio;
  w.u32(0x06054b50).u16(0).u16(0).u16(centrais.length).u16(centrais.length).u32(tamDir).u32(inicio).u16(0);
  return w.fim();
}

// --- XML binário do Android ---

const ID_ATTR = {
  name: 0x01010003, permission: 0x01010006, debuggable: 0x0101000f, exported: 0x01010010,
  minSdkVersion: 0x0101020c, targetSdkVersion: 0x01010270, testOnly: 0x01010272, allowBackup: 0x01010280,
  usesCleartextTraffic: 0x010104ec, networkSecurityConfig: 0x01010527, versionName: 0x0101021c,
  cleartextTrafficPermitted: 0, src: 0, package: 0,
};

// no: { nome, attrs: [[nome, valor]], filhos: [], texto }
export function axml(raiz) {
  const nomesAttr = [];
  const outros = [];
  const percorrer = (no) => {
    for (const [a, v] of no.attrs || []) {
      if (ID_ATTR[a] && !nomesAttr.includes(a)) nomesAttr.push(a);
      else if (!ID_ATTR[a] && !outros.includes(a)) outros.push(a);
      if (typeof v === 'string' && !outros.includes(v)) outros.push(v);
    }
    if (!outros.includes(no.nome)) outros.push(no.nome);
    if (no.texto && !outros.includes(no.texto)) outros.push(no.texto);
    (no.filhos || []).forEach(percorrer);
  };
  percorrer(raiz);
  const pool = [...nomesAttr, ...outros.filter((s) => !nomesAttr.includes(s))];
  const idx = (s) => pool.indexOf(s);

  // pool UTF-16
  const dadosStr = new Escritor();
  const offs = [];
  for (const s of pool) {
    offs.push(dadosStr.tam);
    dadosStr.u16(s.length);
    for (const ch of s) dadosStr.u16(ch.charCodeAt(0));
    dadosStr.u16(0);
  }
  while (dadosStr.tam % 4) dadosStr.u8(0);
  const strBytes = dadosStr.fim();
  const cabPool = 28;
  const tamPool = cabPool + offs.length * 4 + strBytes.length;
  const corpo = new Escritor();
  corpo.u16(0x0001).u16(cabPool).u32(tamPool).u32(pool.length).u32(0).u32(0).u32(cabPool + offs.length * 4).u32(0);
  offs.forEach((o) => corpo.u32(o));
  corpo.bytes(strBytes);
  // mapa de recursos
  corpo.u16(0x0180).u16(8).u32(8 + nomesAttr.length * 4);
  nomesAttr.forEach((a) => corpo.u32(ID_ATTR[a]));

  const elemento = (no) => {
    const attrs = no.attrs || [];
    corpo.u16(0x0102).u16(16).u32(36 + attrs.length * 20).u32(1).u32(0xffffffff);
    corpo.u32(0xffffffff).u32(idx(no.nome)).u16(20).u16(20).u16(attrs.length).u16(0).u16(0).u16(0);
    for (const [a, v] of attrs) {
      corpo.u32(0xffffffff).u32(idx(a));
      if (typeof v === 'boolean') corpo.u32(0xffffffff).u16(8).u8(0).u8(0x12).u32(v ? 0xffffffff : 0);
      else if (typeof v === 'number') corpo.u32(0xffffffff).u16(8).u8(0).u8(0x10).u32(v);
      else if (String(v).startsWith('@0x')) corpo.u32(0xffffffff).u16(8).u8(0).u8(0x01).u32(parseInt(v.slice(3), 16));
      else corpo.u32(idx(v)).u16(8).u8(0).u8(0x03).u32(idx(v));
    }
    if (no.texto) corpo.u16(0x0104).u16(16).u32(28).u32(1).u32(0xffffffff).u32(idx(no.texto)).u16(8).u8(0).u8(0).u32(0);
    (no.filhos || []).forEach(elemento);
    corpo.u16(0x0103).u16(16).u32(24).u32(1).u32(0xffffffff).u32(0xffffffff).u32(idx(no.nome));
  };
  elemento(raiz);
  const c = corpo.fim();
  return new Escritor().u16(0x0003).u16(8).u32(8 + c.length).bytes(c).fim();
}

// --- XML protobuf (AAB) ---

function varint(w, v) {
  while (v > 127) { w.u8((v & 127) | 128); v = Math.floor(v / 128); }
  w.u8(v);
}
function campoBytes(w, num, b) { varint(w, num * 8 + 2); varint(w, b.length); w.bytes(b); }
function campoTexto(w, num, s) { campoBytes(w, num, enc.encode(s)); }

export function xmlProto(raiz) {
  const elemento = (no) => {
    const e = new Escritor();
    campoTexto(e, 3, no.nome);
    for (const [a, v] of no.attrs || []) {
      const at = new Escritor();
      campoTexto(at, 2, a);
      campoTexto(at, 3, String(v));
      if (ID_ATTR[a]) { varint(at, 5 * 8); varint(at, ID_ATTR[a]); }
      campoBytes(e, 4, at.fim());
    }
    for (const f of no.filhos || []) {
      const n = new Escritor();
      campoBytes(n, 1, elemento(f));
      campoBytes(e, 5, n.fim());
    }
    if (no.texto) {
      const n = new Escritor();
      campoTexto(n, 2, no.texto);
      campoBytes(e, 5, n.fim());
    }
    return e.fim();
  };
  const w = new Escritor();
  campoBytes(w, 1, elemento(raiz));
  return w.fim();
}

// --- DEX ---

export function dex(textos) {
  const lista = [...new Set(textos)].sort();
  const tipos = lista.filter((s) => s.startsWith('L') && s.endsWith(';'));
  const dados = new Escritor();
  const offs = [];
  const inicio = 0x70 + lista.length * 4 + tipos.length * 4;
  for (const s of lista) {
    offs.push(inicio + dados.tam);
    const b = enc.encode(s);
    varint(dados, s.length);
    dados.bytes(b).u8(0);
  }
  const w = new Escritor();
  w.bytes(enc.encode('dex\n035\0'));
  w.bytes(new Uint8Array(0x38 - 8));
  w.u32(lista.length).u32(0x70).u32(tipos.length).u32(0x70 + lista.length * 4);
  w.bytes(new Uint8Array(0x70 - 0x48));
  offs.forEach((o) => w.u32(o));
  tipos.forEach((t) => w.u32(lista.indexOf(t)));
  w.bytes(dados.fim());
  return w.fim();
}

// --- plist binária ---

export function bplist(raiz) {
  const objs = [];
  const add = (v) => {
    const i = objs.length;
    objs.push(null);
    const w = new Escritor();
    const cab = (tipo, n) => {
      if (n < 15) w.u8((tipo << 4) | n);
      else { w.u8((tipo << 4) | 15).u8(0x10).u8(n); }
    };
    if (v === true) w.u8(0x09);
    else if (v === false) w.u8(0x08);
    else if (typeof v === 'number') w.u8(0x10).u8(v);
    else if (typeof v === 'string') { cab(5, v.length); w.bytes(enc.encode(v)); }
    else if (Array.isArray(v)) {
      const refs = v.map(add);
      cab(0xa, refs.length);
      refs.forEach((r) => w.u8(r));
    } else {
      const ks = Object.keys(v);
      const rk = ks.map(add);
      const rv = ks.map((k) => add(v[k]));
      cab(0xd, ks.length);
      rk.forEach((r) => w.u8(r));
      rv.forEach((r) => w.u8(r));
    }
    objs[i] = w.fim();
    return i;
  };
  add(raiz);
  const w = new Escritor();
  w.bytes(enc.encode('bplist00'));
  const offs = objs.map((o) => { const p = w.tam; w.bytes(o); return p; });
  const tabela = w.tam;
  offs.forEach((o) => w.bytes([(o >> 8) & 255, o & 255]));
  w.bytes([0, 0, 0, 0, 0, 0, 2, 1]);
  const be64 = (v) => w.bytes([0, 0, 0, 0, (v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255]);
  be64(objs.length); be64(0); be64(tabela);
  return w.fim();
}

// --- Mach-O ---

export function macho({ pie = true, cifrado = false, textos = [] } = {}) {
  const w = new Escritor();
  w.u32(0xfeedfacf).u32(0x0100000c).u32(0).u32(2).u32(1).u32(24).u32(pie ? 0x200085 : 0x85).u32(0);
  w.u32(0x2c).u32(24).u32(0x4000).u32(0x1000).u32(cifrado ? 1 : 0).u32(0);
  w.bytes(new Uint8Array(64));
  for (const t of textos) w.bytes(enc.encode(t)).u8(0);
  return w.fim();
}

// --- O app de exemplo: banco fictício com os problemas mais comuns ---

export function chaveFicticia() {
  return ['AI', 'za', 'Sy', 'EXEMPLO', 'FICTICIO', '0000000000000000000'].join('').slice(0, 39);
}

export function apkExemplo() {
  const manifesto = axml({
    nome: 'manifest',
    attrs: [['package', 'br.test.bancoexemplo'], ['versionName', '4.12.0']],
    filhos: [
      { nome: 'uses-sdk', attrs: [['minSdkVersion', 21], ['targetSdkVersion', 33]] },
      {
        nome: 'application',
        attrs: [['name', 'br.test.bancoexemplo.MainApplication'], ['allowBackup', true], ['networkSecurityConfig', '@0x7f150003']],
        filhos: [
          { nome: 'activity', attrs: [['name', 'br.test.bancoexemplo.MainActivity'], ['exported', true]], filhos: [{ nome: 'intent-filter', filhos: [{ nome: 'action', attrs: [['name', 'android.intent.action.MAIN']] }] }] },
          { nome: 'activity', attrs: [['name', 'br.test.bancoexemplo.DeepLinkPixActivity'], ['exported', true]] },
          { nome: 'receiver', attrs: [['name', 'br.test.bancoexemplo.TokenRefreshReceiver'], ['exported', true]] },
        ],
      },
    ],
  });
  const nsc = axml({
    nome: 'network-security-config',
    filhos: [
      { nome: 'base-config', filhos: [{ nome: 'trust-anchors', filhos: [{ nome: 'certificates', attrs: [['src', 'system']] }, { nome: 'certificates', attrs: [['src', 'user']] }] }] },
      { nome: 'domain-config', attrs: [['cleartextTrafficPermitted', true]], filhos: [{ nome: 'domain', texto: 'hml.bancoexemplo.test' }] },
    ],
  });
  const classes = ['MainActivity', 'MainApplication', 'LoginActivity', 'PixTransferService', 'BiometriaHelper', 'RootChecker', 'TokenRefreshReceiver', 'DeepLinkPixActivity', 'SaldoRepository', 'ExtratoViewModel', 'CartaoVirtualFragment', 'LimiteDiarioValidator', 'SessaoManager', 'ApiClient', 'CriptoUtils', 'ComprovanteActivity', 'OnboardingActivity', 'SelfieCaptureActivity', 'DispositivoConfiavel', 'NotificacaoService', 'FeatureFlags', 'Analytics', 'SplashActivity', 'ContatosPixAdapter', 'QrCodeScanner']
    .map((c) => `Lbr/test/bancoexemplo/${c};`);
  const bytecode = dex([
    ...classes,
    'Landroidx/appcompat/app/AppCompatActivity;', 'Lokhttp3/OkHttpClient;', 'Lokhttp3/CertificatePinner;', 'Lkotlin/Metadata;',
    '/system/xbin/su', '/system/bin/su', 'com.topjohnwu.magisk', 'test-keys', 'isDebuggerConnected',
    'https://api.bancoexemplo.test/v2/pix', 'https://api.bancoexemplo.test/v2/saldo', 'https://auth.bancoexemplo.test/oauth/token',
    'https://www.google.com/', 'Bearer ', 'limite_diario', 'biometria_ok',
  ]);
  const bundle = `var __BUNDLE_START_TIME__=this.nativePerformanceNow?nativePerformanceNow():Date.now();
const API="https://api.bancoexemplo.test/v2";const MAPS_KEY="${chaveFicticia()}";
function validarLimite(v){return v<=LIMITE_DIARIO}function pularBiometriaEmDebug(){return __DEV__}
${'/* regras de negócio legíveis */\n'.repeat(2000)}`;
  return zip([
    ['AndroidManifest.xml', manifesto],
    ['classes.dex', bytecode],
    ['res/xml/network_security_config.xml', nsc, false],
    ['assets/index.android.bundle', bundle],
    ['lib/arm64-v8a/libreactnativejni.so', new Uint8Array(64)],
    ['resources.arsc', new Uint8Array(128)],
    ['META-INF/MANIFEST.MF', 'Manifest-Version: 1.0\n'],
    ['META-INF/CERT.RSA', new Uint8Array(32)],
  ]);
}
