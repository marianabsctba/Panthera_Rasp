// Leitura de APK e AAB.

import { lerXmlAndroid, todos } from './xmlandroid.js';
import { lerDex } from './dex.js';
import { procurarSegredos, procurarHosts, principaisHosts, achadoSegredo, tamanhoLegivel, ehHermes } from './comum.js';

const latin1 = new TextDecoder('latin1');
const utf8 = new TextDecoder('utf-8');

// Sinais procurados nos textos e tipos do bytecode.
const SINAIS = {
  root: [/^\/system\/(?:xbin|bin|sbin)\/su$/, /^\/sbin\/su$/, /Superuser\.apk/, /com\.topjohnwu\.magisk/, /eu\.chainfire\.supersu/, /^test-keys$/, /com\.noshufou\.android\.su/, /com\.koushikdutta\.superuser/, /^Lcom\/scottyab\/rootbeer\//, /^which su$/],
  frida: [/frida/i, /^27042$/, /gum-js-loop/, /linjector/],
  emulador: [/goldfish/, /ranchu/, /genymotion/i, /ro\.kernel\.qemu/, /bluestacks/i, /sdk_gphone/],
  depurador: [/^isDebuggerConnected$/, /^TracerPid/, /^waitingForDebugger$/],
  assinatura: [/^getApkContentsSigners$/, /^getSigningCertificateHistory$/, /^hasSigningCertificate$/, /^hasMultipleSigners$/],
  instalador: [/^getInstallerPackageName$/, /^getInstallSourceInfo$/],
  integrity: [/^Lcom\/google\/android\/play\/core\/integrity\//],
  safetynet: [/^Lcom\/google\/android\/gms\/safetynet\//],
  pin: [/^sha256\/[A-Za-z0-9+/]{43}=$/],
  trustkit: [/^Lcom\/datatheorem\/android\/trustkit\//],
  hostname: [/AllowAllHostnameVerifier|ALLOW_ALL_HOSTNAME_VERIFIER|NoopHostnameVerifier/],
  tela: [/^setFilterTouchesWhenObscured$/, /^getEnabledAccessibilityServiceList$/, /^setRecentsScreenshotEnabled$/, /^registerScreenCaptureCallback$/, /^setHideOverlayWindows$/, /^onFilterTouchEventForSecurity$/],
  rasp: [/^L(?:com\/aheaditec\/talsec|com\/promon|no\/promon|com\/guardsquare\/dexguard\/runtime|com\/zimperium|com\/licel|com\/verimatrix|com\/appdome)\//],
  kotlin: [/^Lkotlin\/Metadata;$/],
};

const BIBLIOTECAS = /^L(?:android|androidx|java|javax|kotlin|kotlinx|dalvik|sun|libcore|com\/google|com\/android|org\/(?:json|xml|w3c|apache|jetbrains|intellij|chromium|reactivestreams|bouncycastle|slf4j|checkerframework)|okhttp3|okio|retrofit2|com\/squareup|com\/facebook|io\/reactivex|com\/fasterxml|com\/bumptech|io\/flutter|io\/grpc|com\/airbnb|dagger|coil|timber|com\/github|io\/sentry|com\/appsflyer|com\/onesignal|com\/adjust|io\/branch|com\/microsoft|com\/amazon|com\/huawei|io\/realm|net\/sqlcipher|org\/greenrobot|com\/jakewharton|io\/ktor|com\/bugsnag|com\/swmansion|expo)\//;

function classeLegivel(nome) {
  return nome.length >= 4 && /[a-z]/.test(nome) && /[A-Z]/.test(nome[0]);
}

function attr(no, nome) {
  return no?.attrs?.[nome];
}

function nomeCurto(n) {
  return String(n || '').split('.').pop();
}

export async function analisarAndroid(zip, arquivo, avisar = () => {}) {
  const aab = zip.porNome.has('base/manifest/AndroidManifest.xml');
  const pre = aab ? 'base/' : '';
  const r = {
    plataforma: 'android',
    formato: aab ? 'aab' : 'apk',
    arquivo: arquivo.name,
    tamanho: arquivo.size,
    id: '', versao: '', min: null, alvo: null,
    stack: 'java',
    controles: {},
    achados: [],
    hosts: [],
    lidos: [],
  };
  const controle = (id, nivel, evid = [], certeza = 'forte') => { r.controles[id] = { nivel, evid, certeza }; };
  const achar = (id, p = {}, evid = [], extra = {}) => r.achados.push({ id, p: { plataforma: 'android', ...p }, evid, ...extra });

  // --- Manifesto ---
  avisar('manifesto');
  const bm = await zip.ler(aab ? 'base/manifest/AndroidManifest.xml' : 'AndroidManifest.xml');
  const man = lerXmlAndroid(bm);
  r.lidos.push('AndroidManifest.xml');
  r.id = attr(man, 'package') || '';
  r.versao = String(attr(man, 'versionName') ?? '');
  const sdk = man.filhos.find((f) => f.nome === 'uses-sdk');
  r.min = Number(attr(sdk, 'minSdkVersion') ?? 1) || null;
  r.alvo = Number(attr(sdk, 'targetSdkVersion') ?? r.min) || r.min;
  const app = man.filhos.find((f) => f.nome === 'application') || { attrs: {}, filhos: [] };

  if (attr(app, 'debuggable') === true) achar('depuravel', {}, ['android:debuggable="true"']);
  if (attr(app, 'testOnly') === true) achar('so_teste', {}, ['android:testOnly="true"']);
  const backup = attr(app, 'allowBackup');
  if (backup !== false) achar('backup', {}, [backup === true ? 'android:allowBackup="true"' : 'android:allowBackup (padrão: true)']);

  let textoClaro = attr(app, 'usesCleartextTraffic');
  const textoClaroPadrao = textoClaro === undefined && (r.alvo ?? 0) < 28;

  // Componentes exportados
  const exportados = [];
  for (const c of app.filhos) {
    if (!['activity', 'activity-alias', 'service', 'receiver', 'provider'].includes(c.nome)) continue;
    if (attr(c, 'permission')) continue;
    const filtros = c.filhos.filter((f) => f.nome === 'intent-filter');
    const lancador = filtros.some((f) => f.filhos.some((a) => a.nome === 'action' && attr(a, 'name') === 'android.intent.action.MAIN'));
    if (lancador) continue;
    let exp = attr(c, 'exported');
    if (exp === undefined) exp = filtros.length > 0 ? (r.alvo ?? 0) < 31 : (c.nome === 'provider' && (r.alvo ?? 0) < 17);
    if (exp === true) exportados.push(`${c.nome}: ${nomeCurto(attr(c, 'name'))}`);
  }
  const ignorar = /FirebaseInstanceIdReceiver|InstallReferrer|CampaignReceiver|androidx|google|facebook|BootReceiver|AppMeasurement/i;
  const relevantes = exportados.filter((e) => !ignorar.test(e));
  if (relevantes.length) achar('exportados', { qtd: relevantes.length, lista: relevantes.slice(0, 4).join(', ') + (relevantes.length > 4 ? '…' : '') }, relevantes.slice(0, 6));

  // --- Configuração de segurança de rede ---
  avisar('rede');
  let nsc = null;
  const refNsc = attr(app, 'networkSecurityConfig');
  const candidatos = zip.entradas.filter((e) => e.nome.startsWith(pre + 'res/') && e.nome.endsWith('.xml') && e.tam < 65536);
  if (refNsc !== undefined) {
    const nomeRef = typeof refNsc === 'string' ? refNsc.replace(/^@/, '').split('/').pop() : '';
    candidatos.sort((a, b) => (b.nome.includes(nomeRef || 'network_security') ? 1 : 0) - (a.nome.includes(nomeRef || 'network_security') ? 1 : 0) || (b.nome.includes('/xml') ? 1 : 0) - (a.nome.includes('/xml') ? 1 : 0));
    for (const e of candidatos.slice(0, 4000)) {
      try {
        const x = lerXmlAndroid(await zip.ler(e));
        if (x.nome === 'network-security-config') { nsc = x; r.lidos.push(e.nome); break; }
      } catch { /* arquivo que não é XML compilado */ }
    }
  }
  let pinNsc = false;
  let certUsuario = (r.alvo ?? 0) < 24 && !nsc;
  const dominiosClaros = [];
  const contagemHosts = new Map();
  if (nsc) {
    for (const no of todos(nsc)) {
      if (no.nome === 'base-config' && attr(no, 'cleartextTrafficPermitted') === true) textoClaro = true;
      if (no.nome === 'domain-config' && attr(no, 'cleartextTrafficPermitted') === true) {
        for (const d of no.filhos.filter((f) => f.nome === 'domain')) dominiosClaros.push(String(attr(d, '#texto') ?? ''));
      }
      if (no.nome === 'pin-set') pinNsc = true;
    }
    for (const bloco of nsc.filhos) {
      if (bloco.nome === 'debug-overrides') continue;
      for (const no of todos(bloco)) {
        if (no.nome === 'certificates' && attr(no, 'src') === 'user') certUsuario = true;
      }
    }
  }
  if (textoClaro === true || textoClaroPadrao) achar('texto_claro', {}, [textoClaro === true ? 'cleartextTrafficPermitted / usesCleartextTraffic = true' : `targetSdkVersion ${r.alvo} (HTTP liberado por padrão)`]);
  else if (dominiosClaros.filter(Boolean).length) achar('ats_excecao', { lista: dominiosClaros.join(', ') }, dominiosClaros);
  if (certUsuario) achar('cert_usuario', {}, [nsc ? '<certificates src="user"/>' : `targetSdkVersion ${r.alvo} (confia no usuário por padrão)`]);

  // --- Bibliotecas nativas e arquivos ---
  const nomes = zip.entradas.map((e) => e.nome);
  const libs = nomes.filter((n) => n.startsWith(pre + 'lib/') && n.endsWith('.so'));
  const temLib = (re) => libs.some((n) => re.test(n.split('/').pop()));
  const gadget = libs.filter((n) => /frida|gadget/i.test(n.split('/').pop()));
  if (gadget.length) achar('gadget_frida', {}, gadget.slice(0, 3));

  const bundleRn = zip.porNome.get(pre + 'assets/index.android.bundle');
  const cordova = nomes.find((n) => /^(?:base\/)?assets\/(?:www|public)\/(?:cordova|capacitor)\.js$/.test(n));
  if (temLib(/^libflutter\.so$/)) r.stack = 'flutter';
  else if (bundleRn || temLib(/^libreactnativejni\.so$/)) r.stack = 'react-native';
  else if (cordova) r.stack = 'cordova';
  else if (temLib(/^libmono(droid|sgen)/) || nomes.some((n) => /assemblies\/.*\.dll$/.test(n))) r.stack = 'xamarin';
  else if (temLib(/^libunity\.so$/)) r.stack = 'other';

  const segredos = new Map();

  // --- Bytecode ---
  const dexes = nomes.filter((n) => new RegExp(`^${pre}(?:dex/)?classes\\d*\\.dex$`).test(n));
  const vistos = Object.fromEntries(Object.keys(SINAIS).map((k) => [k, new Set()]));
  let totalApp = 0;
  let legiveis = 0;
  const exemplos = [];
  for (const [i, nome] of dexes.entries()) {
    avisar('dex', i + 1, dexes.length);
    let d;
    try { d = lerDex(await zip.ler(nome)); } catch { continue; }
    r.lidos.push(nome);
    const testar = (s) => {
      for (const k in SINAIS) {
        if (vistos[k].size >= 6) continue;
        for (const re of SINAIS[k]) if (re.test(s)) { vistos[k].add(s.length > 80 ? s.slice(0, 80) + '…' : s); break; }
      }
    };
    for (const s of d.textos) {
      if (s.length < 3 || s.length > 400) continue;
      testar(s);
      if (s.includes('https://')) procurarHosts(s, contagemHosts);
      if (/AIza|AKIA|ASIA|PRIVATE KEY|_live_|xox|gh[pousr]_/.test(s)) procurarSegredos(s, segredos);
    }
    for (const t of d.tipos) {
      if (!t.startsWith('L') || !t.endsWith(';')) continue;
      if (BIBLIOTECAS.test(t)) continue;
      const simples = t.slice(1, -1).split('/').pop().split('$')[0];
      if (!simples || /^\d+$/.test(simples) || simples === 'R' || simples === 'BuildConfig') continue;
      totalApp++;
      if (classeLegivel(simples)) {
        legiveis++;
        if (exemplos.length < 3 && /(Login|Auth|Pix|Payment|Pagamento|Token|Senha|Password|Account|Conta|Transfer|Card|Cartao|Main|Home)/.test(simples)) exemplos.push(t.slice(1, -1).replace(/\//g, '.'));
      }
    }
  }
  if (vistos.kotlin.size && r.stack === 'java') r.stack = 'kotlin';

  // Ofuscação
  const comercial = vistos.rasp.size > 0;
  if (comercial) achar('rasp_terceiro', {}, [...vistos.rasp].slice(0, 3));
  if (r.stack === 'flutter') {
    controle('ofuscacao', 'desconhecido', ['libapp.so'], 'fraca');
    achar('dart_desconhecido', {}, ['lib/*/libapp.so']);
  } else if (totalApp >= 20) {
    const pct = Math.round((legiveis / totalApp) * 100);
    if (comercial) controle('ofuscacao', 'parcial', [`${pct}%`]);
    else if (pct >= 60) {
      controle('ofuscacao', 'ausente', [`${pct}% legível`]);
      achar('sem_ofuscacao', { pct, ex: (exemplos[0] || '').split('.').pop() || '-' }, exemplos.length ? exemplos : [`${legiveis}/${totalApp}`]);
    } else {
      controle('ofuscacao', 'caseira', [`${pct}% legível`]);
      achar('ofuscacao_leve', {}, [`${legiveis}/${totalApp}`]);
    }
  }

  // JavaScript dentro do pacote
  if (bundleRn) {
    avisar('js');
    const b = await zip.ler(bundleRn);
    r.lidos.push(bundleRn.nome);
    if (!ehHermes(b)) {
      if (!r.controles.ofuscacao || r.controles.ofuscacao.nivel !== 'parcial') controle('ofuscacao', 'ausente', ['index.android.bundle']);
      achar('js_legivel', { arquivo: 'index.android.bundle', tam: tamanhoLegivel(b.length) }, ['assets/index.android.bundle']);
      const texto = utf8.decode(b.subarray(0, 40 * 1024 * 1024));
      procurarSegredos(texto, segredos);
      procurarHosts(texto, contagemHosts);
    }
  } else if (cordova) {
    const js = nomes.filter((n) => /^(?:base\/)?assets\/(?:www|public)\/.*\.js$/.test(n));
    const total = js.reduce((s, n) => s + (zip.porNome.get(n)?.tam || 0), 0);
    controle('ofuscacao', 'ausente', [cordova]);
    achar('js_legivel', { arquivo: cordova.replace(/^base\//, '').replace(/[^/]+$/, '*.js'), tam: tamanhoLegivel(total) }, js.slice(0, 4));
  }

  // Recursos compilados guardam chaves do Firebase e afins.
  const arsc = zip.porNome.get('resources.arsc') || zip.porNome.get('base/resources.pb');
  if (arsc && arsc.tam < 60 * 1024 * 1024) {
    const t = latin1.decode(await zip.ler(arsc));
    procurarSegredos(t, segredos);
    procurarHosts(t, contagemHosts);
  }

  // Integridade do aparelho
  const ev = (k) => [...vistos[k]];
  if (comercial) controle('integridade', 'presente', ev('rasp'));
  else if (vistos.integrity.size) {
    controle('integridade', 'parcial', ev('integrity'));
    achar('so_atestacao', { qual: 'Play Integrity' }, ev('integrity').slice(0, 2));
  } else if (vistos.root.size) {
    controle('integridade', 'caseira', ev('root'));
    achar('integridade_caseira', {}, ev('root'));
  } else {
    controle('integridade', 'ausente', [], 'fraca');
    achar('sem_integridade');
  }
  if (vistos.safetynet.size && !vistos.integrity.size) achar('safetynet', {}, ev('safetynet').slice(0, 2));

  // Instrumentação e depurador
  if (comercial) {
    controle('instrumentacao', 'presente', ev('rasp'));
    controle('depuracao', 'presente', ev('rasp'));
  } else {
    if (vistos.frida.size) { controle('instrumentacao', 'caseira', ev('frida')); achar('instrumentacao_caseira', {}, ev('frida')); }
    else { controle('instrumentacao', 'ausente', [], 'fraca'); achar('sem_instrumentacao'); }
    if (vistos.depurador.size) controle('depuracao', 'caseira', ev('depurador'));
    else { controle('depuracao', 'ausente', [], 'fraca'); achar('sem_depurador'); }
  }

  // Emulador
  if (comercial) controle('emulador', 'presente', ev('rasp'));
  else if (vistos.emulador.size) { controle('emulador', 'caseira', ev('emulador')); achar('emulador_caseiro', {}, ev('emulador')); }
  else { controle('emulador', 'ausente', [], 'fraca'); achar('sem_emulador'); }

  // Adulteração
  if (comercial) controle('adulteracao', 'presente', ev('rasp'));
  else if (vistos.assinatura.size || vistos.instalador.size) {
    controle('adulteracao', 'caseira', [...ev('assinatura'), ...ev('instalador')]);
    achar('adulteracao_caseira', {}, [...ev('assinatura'), ...ev('instalador')].slice(0, 4));
  } else { controle('adulteracao', 'ausente', [], 'fraca'); achar('sem_adulteracao'); }

  // Pinagem
  const pins = ev('pin');
  if (pinNsc || pins.length || vistos.trustkit.size) {
    const evid = [pinNsc ? '<pin-set> na configuração de rede' : null, ...pins.map((p) => p.slice(0, 18) + '…'), ...ev('trustkit')].filter(Boolean);
    if (comercial) controle('rede', 'presente', evid);
    else { controle('rede', 'parcial', evid); achar('pinning_burlavel', {}, evid.slice(0, 4)); }
  } else if (comercial) controle('rede', 'parcial', ev('rasp'));
  else { controle('rede', 'ausente', [], 'fraca'); if (!certUsuario) achar('sem_pinning'); }
  if (vistos.hostname.size) achar('hostname_aberto', {}, ev('hostname'));

  // Tela
  if (vistos.tela.size) controle('tela', 'caseira', ev('tela'));
  else if (!comercial) { controle('tela', 'ausente', [], 'fraca'); achar('tela_aberta'); }

  // Assinatura antiga
  if (!aab && !zip.blocoAssinatura && nomes.some((n) => /^META-INF\/.*\.(RSA|DSA|EC)$/i.test(n)) && (r.min ?? 99) < 24) achar('assinatura_v1', { min: r.min }, ['META-INF/*.RSA', 'sem APK Signing Block']);
  if ((r.min ?? 99) < 26) achar('sistema_antigo', { min: `Android API ${r.min}` }, [`minSdkVersion ${r.min}`], { grav: (r.min ?? 99) < 23 ? 'media' : 'baixa' });

  const seg = achadoSegredo(segredos);
  if (seg) r.achados.push({ ...seg, p: { plataforma: 'android', ...seg.p } });
  r.hosts = principaisHosts(contagemHosts);
  r.comercial = comercial;
  return r;
}
