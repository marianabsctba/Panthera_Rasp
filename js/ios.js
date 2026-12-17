// Leitura de IPA.

import { lerPlist } from './plist.js';
import { lerMacho } from './macho.js';
import { procurarSegredos, procurarHosts, principaisHosts, achadoSegredo, tamanhoLegivel, ehHermes } from './comum.js';

const latin1 = new TextDecoder('latin1');

const SINAIS = {
  jailbreak: [/\/Applications\/Cydia\.app/, /cydia:\/\//, /\/private\/var\/lib\/apt/, /MobileSubstrate/, /\/var\/jb\b/, /\/Applications\/Sileo\.app/, /\/usr\/sbin\/sshd/, /\/etc\/apt\b/],
  frida: [/frida-server|frida-gadget|FridaGadget|re\.frida/i, /\b27042\b/],
  depurador: [/\bP_TRACED\b/, /PT_DENY_ATTACH/, /\b_ptrace\b/],
  simulador: [/SIMULATOR_DEVICE_NAME|TARGET_OS_SIMULATOR|isSimulator/],
  attest: [/DCAppAttestService/, /DCDevice/],
  pinning: [/TrustKit|TSKPinningValidator/, /PinnedCertificatesTrustEvaluator|PublicKeysTrustEvaluator/, /pinnedCertificates|pinnedPublicKeys/, /sha256\/[A-Za-z0-9+/]{43}=/],
  tela: [/UIScreenCapturedDidChangeNotification/, /UIApplicationUserDidTakeScreenshotNotification/, /\bisCaptured\b/],
  rasp: [/talsec|Promon|Shield\.framework|Appdome|Zimperium|Guardsquare|iXGuard/],
};

function verdade(v) {
  return v === true || v === 'true' || v === 1;
}

export async function analisarIos(zip, arquivo, avisar = () => {}) {
  const r = {
    plataforma: 'ios', formato: 'ipa', arquivo: arquivo.name, tamanho: arquivo.size,
    id: '', versao: '', min: null, alvo: null, stack: 'swift',
    controles: {}, achados: [], hosts: [], lidos: [],
  };
  const controle = (id, nivel, evid = [], certeza = 'forte') => { r.controles[id] = { nivel, evid, certeza }; };
  const achar = (id, p = {}, evid = [], extra = {}) => r.achados.push({ id, p: { plataforma: 'ios', ...p }, evid, ...extra });

  const plistEnt = zip.entradas.find((e) => /^Payload\/[^/]+\.app\/Info\.plist$/.test(e.nome));
  if (!plistEnt) throw new Error('ipa-sem-app');
  const pastaApp = plistEnt.nome.replace(/Info\.plist$/, '');
  avisar('manifesto');
  const info = lerPlist(await zip.ler(plistEnt)) || {};
  r.lidos.push(plistEnt.nome);
  r.id = info.CFBundleIdentifier || '';
  r.versao = info.CFBundleShortVersionString || info.CFBundleVersion || '';
  r.min = info.MinimumOSVersion || null;

  // App Transport Security
  const ats = info.NSAppTransportSecurity || {};
  if (verdade(ats.NSAllowsArbitraryLoads)) achar('texto_claro', {}, ['NSAllowsArbitraryLoads = true']);
  const excecoes = Object.entries(ats.NSExceptionDomains || {}).filter(([, v]) => verdade(v?.NSExceptionAllowsInsecureHTTPLoads) || verdade(v?.NSTemporaryExceptionAllowsInsecureHTTPLoads)).map(([d]) => d);
  if (excecoes.length) achar('ats_excecao', { lista: excecoes.join(', ') }, excecoes.slice(0, 6));

  const nomes = zip.entradas.map((e) => e.nome).filter((n) => n.startsWith(pastaApp));
  const rel = (n) => n.slice(pastaApp.length);
  const gadget = nomes.filter((n) => /frida|gadget/i.test(rel(n)));
  if (gadget.length) achar('gadget_frida', {}, gadget.slice(0, 3).map(rel));

  const jsbundle = zip.porNome.get(pastaApp + 'main.jsbundle');
  const cordova = nomes.find((n) => /^(?:www|public)\/(?:cordova|capacitor)\.js$/.test(rel(n)));
  if (nomes.some((n) => rel(n).startsWith('Frameworks/Flutter.framework/'))) r.stack = 'flutter';
  else if (jsbundle) r.stack = 'react-native';
  else if (cordova) r.stack = 'cordova';
  else if (nomes.some((n) => /\.dll$/.test(n) || rel(n).startsWith('Frameworks/Xamarin'))) r.stack = 'xamarin';

  const segredos = new Map();
  const contagemHosts = new Map();
  const vistos = Object.fromEntries(Object.keys(SINAIS).map((k) => [k, new Set()]));
  const varrer = (texto) => {
    for (const k in SINAIS) {
      for (const re of SINAIS[k]) {
        const m = texto.match(re);
        if (m && vistos[k].size < 6) vistos[k].add(m[0]);
      }
    }
    procurarSegredos(texto, segredos);
    procurarHosts(texto, contagemHosts);
  };

  // Executável principal
  const exe = info.CFBundleExecutable && zip.porNome.get(pastaApp + info.CFBundleExecutable);
  if (exe) {
    avisar('binario');
    const b = await zip.ler(exe);
    r.lidos.push(exe.nome);
    const m = lerMacho(b);
    if (m) {
      if (!m.pie) achar('sem_pie', {}, ['MH_PIE ausente']);
      if (m.cifrado === false) achar('binario_aberto', {}, ['LC_ENCRYPTION_INFO cryptid = 0']);
      if (m.bibliotecas.some((l) => /libswiftCore/.test(l))) r.stack = r.stack === 'swift' ? 'swift' : r.stack;
      else if (r.stack === 'swift') r.stack = 'objc';
    }
    varrer(latin1.decode(b));
  }

  // Frameworks embutidos podem carregar a proteção.
  for (const n of nomes.filter((x) => /^Frameworks\/[^/]+\.framework\/[^/.]+$/.test(rel(x))).slice(0, 40)) {
    if (SINAIS.rasp.some((re) => re.test(n))) vistos.rasp.add(rel(n).split('/')[1]);
  }

  // JavaScript
  if (jsbundle) {
    const b = await zip.ler(jsbundle);
    if (!ehHermes(b)) {
      controle('ofuscacao', 'ausente', ['main.jsbundle']);
      achar('js_legivel', { arquivo: 'main.jsbundle', tam: tamanhoLegivel(b.length) }, ['main.jsbundle']);
      varrer(new TextDecoder().decode(b.subarray(0, 40 * 1024 * 1024)));
    }
  } else if (cordova) {
    const js = nomes.filter((n) => /^(?:www|public)\/.*\.js$/.test(rel(n)));
    const total = js.reduce((s, n) => s + (zip.porNome.get(n)?.tam || 0), 0);
    controle('ofuscacao', 'ausente', [rel(cordova)]);
    achar('js_legivel', { arquivo: rel(cordova).replace(/[^/]+$/, '*.js'), tam: tamanhoLegivel(total) }, js.slice(0, 4).map(rel));
  }

  const ev = (k) => [...vistos[k]];
  const comercial = vistos.rasp.size > 0;
  if (comercial) achar('rasp_terceiro', {}, ev('rasp'));

  if (comercial) controle('integridade', 'presente', ev('rasp'));
  else if (vistos.attest.size) { controle('integridade', 'parcial', ev('attest')); achar('so_atestacao', { qual: 'App Attest / DeviceCheck' }, ev('attest')); }
  else if (vistos.jailbreak.size) { controle('integridade', 'caseira', ev('jailbreak')); achar('integridade_caseira', {}, ev('jailbreak')); }
  else { controle('integridade', 'ausente', [], 'fraca'); achar('sem_integridade'); }

  if (comercial) { controle('instrumentacao', 'presente', ev('rasp')); controle('depuracao', 'presente', ev('rasp')); controle('adulteracao', 'presente', ev('rasp')); controle('emulador', 'presente', ev('rasp')); }
  else {
    if (vistos.frida.size) { controle('instrumentacao', 'caseira', ev('frida')); achar('instrumentacao_caseira', {}, ev('frida')); }
    else { controle('instrumentacao', 'ausente', [], 'fraca'); achar('sem_instrumentacao'); }
    if (vistos.depurador.size) controle('depuracao', 'caseira', ev('depurador'));
    else { controle('depuracao', 'ausente', [], 'fraca'); achar('sem_depurador'); }
    if (vistos.simulador.size) controle('emulador', 'caseira', ev('simulador'));
    else { controle('emulador', 'ausente', [], 'fraca'); achar('sem_emulador'); }
    controle('adulteracao', 'ausente', [], 'fraca');
    achar('sem_adulteracao');
  }

  if (vistos.pinning.size) {
    if (comercial) controle('rede', 'presente', ev('pinning'));
    else { controle('rede', 'parcial', ev('pinning')); achar('pinning_burlavel', {}, ev('pinning')); }
  } else { controle('rede', 'ausente', [], 'fraca'); achar('sem_pinning'); }

  if (vistos.tela.size) controle('tela', 'caseira', ev('tela'));
  else if (!comercial) { controle('tela', 'ausente', [], 'fraca'); achar('tela_aberta'); }

  if (!r.controles.ofuscacao) controle('ofuscacao', comercial ? 'parcial' : 'desconhecido', [], 'fraca');

  const maior = parseInt(String(r.min || '99'), 10);
  if (maior < 15) achar('sistema_antigo', { min: `iOS ${r.min}` }, [`MinimumOSVersion ${r.min}`], { grav: maior < 13 ? 'media' : 'baixa' });

  const seg = achadoSegredo(segredos);
  if (seg) r.achados.push({ ...seg, p: { plataforma: 'ios', ...seg.p } });
  r.hosts = principaisHosts(contagemHosts);
  r.comercial = comercial;
  return r;
}
