// Testes: leitura de APK, AAB e IPA fabricados, avaliação, configuração e textos.
import { readFile, readdir } from 'node:fs/promises';
import { apkExemplo, zip, axml, xmlProto, dex, bplist, macho, chaveFicticia } from './fabrica.js';
import { analisarPacote } from '../js/analisar.js';
import { lerPlist } from '../js/plist.js';
import { avaliar } from '../js/avaliar.js';
import { respostasVazias } from '../js/questionario.js';
import { xmlAndroid, plistIos } from '../js/configuracao.js';
import { ACHADOS } from '../js/achados.js';
import { CONTROLES, CENARIOS } from '../js/protecoes.js';
import { PERGUNTAS } from '../js/questionario.js';
import { definirLingua } from '../js/i18n.js';

let falhas = 0;
let total = 0;
function ok(cond, nome) {
  total++;
  if (!cond) { falhas++; console.log(`  FALHOU: ${nome}`); }
}
const ids = (r) => r.achados.map((a) => a.id);

// --- APK de exemplo ---
{
  const r = await analisarPacote(new File([apkExemplo()], 'banco.apk'));
  ok(r.plataforma === 'android' && r.formato === 'apk', 'apk reconhecido');
  ok(r.id === 'br.test.bancoexemplo' && r.versao === '4.12.0', 'pacote e versão');
  ok(r.min === 21 && r.alvo === 33, 'sdk');
  ok(r.stack === 'react-native', 'stack react native');
  for (const id of ['backup', 'exportados', 'cert_usuario', 'sem_ofuscacao', 'js_legivel', 'integridade_caseira', 'sem_instrumentacao', 'sem_emulador', 'sem_adulteracao', 'tela_aberta', 'assinatura_v1', 'segredo', 'ats_excecao']) ok(ids(r).includes(id), `apk: achado ${id}`);
  ok(!ids(r).includes('depuravel'), 'apk: não depurável');
  ok(r.hosts.includes('api.bancoexemplo.test'), 'apk: hosts');
  ok(!r.hosts.some((h) => h.includes('google')), 'apk: ignora google');
  const seg = r.achados.find((a) => a.id === 'segredo');
  ok(seg.grav === 'baixa' && !seg.evid.join().includes(chaveFicticia()), 'segredo mascarado e só Google = baixa');
  ok(r.controles.integridade.nivel === 'caseira', 'root caseiro');
  ok(r.controles.depuracao.nivel === 'caseira', 'depurador caseiro');
  const exp = r.achados.find((a) => a.id === 'exportados');
  ok(exp.p.qtd === 2 && !exp.p.lista.includes('MainActivity'), 'exportados sem o lançador');
}

// --- APK assinado v2, ofuscado, com pinagem, depurável ---
{
  const man = axml({ nome: 'manifest', attrs: [['package', 'br.test.loja']], filhos: [
    { nome: 'uses-sdk', attrs: [['minSdkVersion', 26], ['targetSdkVersion', 34]] },
    { nome: 'application', attrs: [['debuggable', true], ['allowBackup', false], ['usesCleartextTraffic', true]] },
  ] });
  const curtas = Array.from({ length: 60 }, (_, i) => `Lb/c/${String.fromCharCode(97 + (i % 26))}${i >= 26 ? String.fromCharCode(97 + (i % 7)) : ''};`);
  const d = dex([...curtas, 'Lcom/google/android/play/core/integrity/IntegrityManager;', 'sha256/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=', 'Lokhttp3/CertificatePinner;', 'frida-server', 'goldfish', 'Lkotlin/Metadata;']);
  const b = zip([['AndroidManifest.xml', man], ['classes.dex', d], ['lib/arm64-v8a/libfrida-gadget.so', new Uint8Array(8)]], { blocoAssinatura: true });
  const r = await analisarPacote(new File([b], 'loja.apk'));
  for (const id of ['depuravel', 'texto_claro', 'ofuscacao_leve', 'so_atestacao', 'pinning_burlavel', 'instrumentacao_caseira', 'emulador_caseiro', 'gadget_frida']) ok(ids(r).includes(id), `apk2: achado ${id}`);
  for (const id of ['backup', 'assinatura_v1', 'sem_pinning', 'sistema_antigo', 'cert_usuario']) ok(!ids(r).includes(id), `apk2: sem ${id}`);
  ok(r.stack === 'kotlin', 'apk2: kotlin');
  ok(r.controles.integridade.nivel === 'parcial', 'apk2: play integrity parcial');
}

// --- AAB (XML em protobuf) ---
{
  const man = xmlProto({ nome: 'manifest', attrs: [['package', 'br.test.saude'], ['versionName', '2.0']], filhos: [
    { nome: 'uses-sdk', attrs: [['minSdkVersion', 24], ['targetSdkVersion', 34]] },
    { nome: 'application', attrs: [['allowBackup', false], ['networkSecurityConfig', '@xml/network_security_config']] },
  ] });
  const nsc = xmlProto({ nome: 'network-security-config', filhos: [
    { nome: 'domain-config', filhos: [{ nome: 'domain', texto: 'api.saude.test' }, { nome: 'pin-set', filhos: [{ nome: 'pin', attrs: [['digest', 'SHA-256']], texto: 'abc' }] }] },
  ] });
  const b = zip([['base/manifest/AndroidManifest.xml', man], ['base/res/xml/network_security_config.xml', nsc], ['base/dex/classes.dex', dex(['Lbr/test/saude/ProntuarioActivity;'])], ['base/lib/arm64-v8a/libflutter.so', new Uint8Array(4)]]);
  const r = await analisarPacote(new File([b], 'saude.aab'));
  ok(r.formato === 'aab' && r.id === 'br.test.saude' && r.versao === '2.0', 'aab: manifesto em protobuf');
  ok(r.min === 24, 'aab: sdk');
  ok(r.stack === 'flutter', 'aab: flutter');
  ok(ids(r).includes('pinning_burlavel'), 'aab: pin-set lido');
  ok(ids(r).includes('dart_desconhecido'), 'aab: dart');
  ok(!ids(r).includes('backup'), 'aab: backup desligado');
}

// --- IPA ---
{
  const info = bplist({ CFBundleIdentifier: 'br.test.carteira', CFBundleShortVersionString: '7.1', CFBundleExecutable: 'Carteira', MinimumOSVersion: '12.0', NSAppTransportSecurity: { NSAllowsArbitraryLoads: true, NSExceptionDomains: { 'legado.carteira.test': { NSExceptionAllowsInsecureHTTPLoads: true } } } });
  const lido = lerPlist(info);
  ok(lido.CFBundleIdentifier === 'br.test.carteira' && lido.NSAppTransportSecurity.NSAllowsArbitraryLoads === true, 'bplist lida');
  const bin = macho({ pie: false, cifrado: false, textos: ['/Applications/Cydia.app', 'https://api.carteira.test/v1', 'UIScreenCapturedDidChangeNotification', 'PT_DENY_ATTACH'] });
  const b = zip([['Payload/Carteira.app/Info.plist', info], ['Payload/Carteira.app/Carteira', bin], ['Payload/Carteira.app/main.jsbundle', 'var a="https://api.carteira.test/x";']]);
  const r = await analisarPacote(new File([b], 'carteira.ipa'));
  ok(r.plataforma === 'ios' && r.id === 'br.test.carteira' && r.versao === '7.1', 'ipa: Info.plist');
  for (const id of ['texto_claro', 'ats_excecao', 'sem_pie', 'binario_aberto', 'integridade_caseira', 'js_legivel', 'sistema_antigo', 'sem_pinning', 'sem_instrumentacao']) ok(ids(r).includes(id), `ipa: achado ${id}`);
  ok(r.stack === 'react-native', 'ipa: react native');
  ok(r.controles.tela.nivel === 'caseira' && r.controles.depuracao.nivel === 'caseira', 'ipa: tela e depurador caseiros');
  ok(r.hosts[0] === 'api.carteira.test', 'ipa: hosts');
}

// --- plist XML ---
{
  const x = lerPlist(new TextEncoder().encode('<?xml version="1.0"?><!DOCTYPE plist><plist version="1.0"><dict><key>A</key><string>b &amp; c</string><key>N</key><integer>3</integer><key>L</key><array><true/><false/></array><key>D</key><dict/></dict></plist>'));
  ok(x.A === 'b & c' && x.N === 3 && x.L[0] === true && x.L[1] === false, 'plist XML');
}

// --- Avaliação ---
{
  const r = await analisarPacote(new File([apkExemplo()], 'banco.apk'));
  const resp = respostasVazias();
  resp.setor = 'banco';
  resp.temos.add('frida');
  resp.incidentes.add('mao_fantasma');
  const av = avaliar([r], resp);
  ok(av.notaHoje < 30 && av.notaCom >= 80, `notas ${av.notaHoje} -> ${av.notaCom}`);
  ok(av.porId.instrumentacao.nivel === 'caseira' && av.porId.instrumentacao.origem === 'declarado', 'declaração sobe nível sem prova contrária');
  ok(av.achados.find((a) => a.id === 'sem_instrumentacao').declarado, 'achado marca declaração não vista');
  ok(av.porId.integridade.nivel === 'caseira' && av.porId.integridade.origem === 'pacote', 'pacote manda quando há prova');
  ok(av.cenarios[0].id === 'mao_fantasma' && av.cenarios[0].vivido, 'cenário vivido primeiro');
  ok(av.passam > 0, 'ataques passam');

  const vazio = avaliar([], respostasVazias());
  ok(vazio.achados.length === 0 && vazio.controles.every((c) => c.nivel === 'desconhecido'), 'sem pacote e sem respostas');
  const so = respostasVazias();
  so.temos.add('nenhum');
  so.visibilidade = 'nao';
  const av2 = avaliar([], so);
  ok(av2.controles.every((c) => c.nivel === 'ausente') && av2.passam === CENARIOS.length, 'só questionário, nada declarado');

  const x = xmlAndroid(r, resp);
  ok(x.startsWith('<?xml') && x.includes('<bundleName>br.test.bancoexemplo</bundleName>') && x.includes('<stack>react-native</stack>'), 'xml android: geral');
  ok(x.includes('<mode>monitor</mode>') && x.includes('<host domain="api.bancoexemplo.test">') && x.includes('<obfuscateJs>true</obfuscateJs>'), 'xml android: monitor, hosts e js');
  const abre = (x.match(/<([a-zA-Z]+)[ >]/g) || []).length;
  const fecha = (x.match(/<\/[a-zA-Z]+>|\/>/g) || []).length;
  ok(abre === fecha, `xml android equilibrado (${abre}/${fecha})`);
  const p = plistIos({ id: 'br.test.x', stack: 'swift', hosts: [] }, resp);
  ok(p.includes('<key>jailbreak_detection</key>') && p.includes('<key>bundle-id</key>') && p.includes('<key>sim_detection</key>'), 'plist ios');
  ok(lerPlist(new TextEncoder().encode(p))['bundle-id'] === 'br.test.x', 'plist ios é válida');
}

// --- Textos nas três línguas ---
for (const l of ['pt', 'en', 'es']) {
  definirLingua(l);
  const p = { plataforma: 'android', pct: 80, ex: 'X', arquivo: 'a', tam: '1 KB', qtd: 1, tipos: 'AWS', lista: 'x', qual: 'y', min: 21 };
  for (const [id, a] of Object.entries(ACHADOS)) ok(a.titulo(p) && a.texto(p), `${l}: achado ${id}`);
  for (const c of CONTROLES) ok(c.nome() && c.faz(), `${l}: controle ${c.id}`);
  for (const c of CENARIOS) ok(c.nome() && c.como() && c.com(), `${l}: cenário ${c.id}`);
  for (const q of PERGUNTAS) ok(q.texto() && q.opcoes().every(([, r]) => r), `${l}: pergunta ${q.id}`);
}
definirLingua('pt');

// --- Regras do repositório ---
{
  const raiz = new URL('..', import.meta.url);
  const arquivos = ['index.html', 'estilo.css', 'README.md', ...(await readdir(new URL('js/', raiz))).map((f) => `js/${f}`), ...(await readdir(new URL('ferramentas/', raiz))).map((f) => `ferramentas/${f}`)];
  for (const f of arquivos) {
    const s = await readFile(new URL(f, raiz), 'utf8').catch(() => '');
    ok(!new RegExp(String.fromCharCode(91, 0x2013, 0x2014, 93)).test(s), `${f}: sem travessão`);
    if (f.startsWith('js/') && f !== 'js/configuracao.js' && f !== 'js/exemplo.js') ok(!/\bMAD\b|mobileappdefense|madConfiguration/i.test(s), `${f}: tela sem nome de fornecedor`);
    if (f.startsWith('js/') && f !== 'js/configuracao.js') ok(!/fetch\(|XMLHttpRequest|WebSocket|sendBeacon/.test(s), `${f}: sem conexão de rede`);
  }
  const html = await readFile(new URL('index.html', raiz), 'utf8');
  ok(html.includes("connect-src 'none'"), 'CSP sem conexão');
}

console.log(falhas ? `${falhas} de ${total} falharam` : `${total} testes passaram`);
process.exit(falhas ? 1 : 0);
