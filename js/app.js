// Tela do Panthera Rasp.

import { analisarPacote, EXTENSOES } from './analisar.js';
import { avaliar } from './avaliar.js';
import { CONTROLE, CENARIOS, nomeNivel, nomeSetor } from './protecoes.js';
import { ACHADOS, GRAVIDADES, nomeGrav } from './achados.js';
import { PERGUNTAS, respostasVazias } from './questionario.js';
import { xmlAndroid, plistIos } from './configuracao.js';
import { tamanhoLegivel } from './comum.js';
import { definirLingua, lingua, LOCALE, LINGUAS, tr } from './i18n.js';
import { t } from './textos.js';
import { EXEMPLO_APK } from './exemplo.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

let pacotes = [];
let respostas = respostasVazias();
let resultado = null;
let tela = 'entrada';
let abaAtual = 'cenarios';
const filtroGrav = new Set();

// --- Língua ---

function linguaInicial() {
  try {
    const g = localStorage.getItem('rasp-lingua');
    if (LINGUAS.includes(g)) return g;
  } catch { /* sem localStorage */ }
  const nav = (navigator.language || 'pt').slice(0, 2);
  return LINGUAS.includes(nav) ? nav : 'en';
}

function aplicarTextos() {
  document.documentElement.lang = LOCALE[lingua()];
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = t(el.dataset.t);
  for (const el of document.querySelectorAll('[data-t-html]')) el.innerHTML = t(el.dataset.tHtml);
  for (const b of document.querySelectorAll('[data-lingua]')) b.setAttribute('aria-pressed', String(b.dataset.lingua === lingua()));
  if (tela === 'perguntas') mostrarPerguntas();
  if (tela === 'resultado') mostrarResultado();
}

// --- Telas ---

function irPara(nome) {
  tela = nome;
  for (const s of ['entrada', 'perguntas', 'resultado']) $(`tela-${s}`).hidden = s !== nome;
  $('recomecar').hidden = nome === 'entrada';
  window.scrollTo(0, 0);
}

function recomecar() {
  pacotes = [];
  respostas = respostasVazias();
  resultado = null;
  abaAtual = 'cenarios';
  filtroGrav.clear();
  $('erro').textContent = '';
  $('progresso').textContent = '';
  irPara('entrada');
}

// --- Leitura dos pacotes ---

async function lerArquivos(lista) {
  const arquivos = [...lista].filter((f) => EXTENSOES.test(f.name));
  $('erro').textContent = '';
  if (!arquivos.length) { $('erro').textContent = t('erro_zip'); return; }
  const novos = [];
  for (const f of arquivos) {
    try {
      const r = await analisarPacote(f, (etapa, i, n) => {
        $('progresso').textContent = `${t('lendo')} ${f.name}: ${t(`etapa_${etapa}`)}${n > 1 ? ` ${i}/${n}` : ''}…`;
      });
      novos.push(r);
    } catch (e) {
      console.error(e);
      $('erro').textContent = `${f.name}: ${e.message === 'entrada-grande' ? t('erro_grande') : t('erro_zip')}`;
    }
  }
  $('progresso').textContent = '';
  if (!novos.length) return;
  pacotes = novos;
  for (const p of pacotes) respostas.plataformas.add(p.plataforma);
  mostrarPerguntas();
  irPara('perguntas');
}

function nomeStack(s) {
  return { flutter: 'Flutter', 'react-native': 'React Native', cordova: 'Cordova / Capacitor', xamarin: 'Xamarin / .NET', kotlin: 'Kotlin', java: 'Java', swift: 'Swift', objc: 'Objective-C', other: tr('Outra', 'Other', 'Otra') }[s] || s;
}

function descricaoPacote(p) {
  const min = p.plataforma === 'android' ? `API ${p.min ?? '?'}+` : `iOS ${p.min ?? '?'}+`;
  return `${p.formato.toUpperCase()} · ${tamanhoLegivel(p.tamanho)} · ${nomeStack(p.stack)} · ${min} · v${p.versao || '?'}`;
}

// --- Questionário ---

function mostrarPerguntas() {
  $('pacotes-caixa').hidden = !pacotes.length;
  $('pacotes').innerHTML = pacotes.map((p) => `<div class="pacote"><span class="plat">${p.plataforma === 'ios' ? 'iOS' : 'Android'}</span><h3>${esc(p.id || p.arquivo)}</h3><p>${esc(descricaoPacote(p))}</p><p><b>${p.achados.filter((a) => (a.grav || ACHADOS[a.id].grav) !== 'info').length}</b> ${esc(t('achadosNoPacote'))}</p></div>`).join('');
  $('perguntas').innerHTML = PERGUNTAS.filter((q) => !(q.soSemPacote && pacotes.length)).map((q) => {
    const marcado = (v) => (q.multi ? respostas[q.id].has(v) : respostas[q.id] === v);
    const dica = q.multi ? `<small>${esc(tr('pode marcar mais de uma', 'select all that apply', 'puede marcar más de una'))}</small>` : '';
    return `<fieldset class="pergunta"><legend>${esc(q.texto())}${dica}</legend><div class="opcoes">${q.opcoes().map(([v, rot]) => `<button type="button" class="opcao" data-q="${q.id}" data-v="${v}" aria-pressed="${marcado(v)}">${esc(rot)}</button>`).join('')}</div></fieldset>`;
  }).join('');
}

function marcar(q, v) {
  const p = PERGUNTAS.find((x) => x.id === q);
  if (p.multi) {
    const s = respostas[q];
    const exclusivos = ['nenhum', 'nao_sei'];
    if (s.has(v)) s.delete(v);
    else {
      if (exclusivos.includes(v)) s.clear();
      else exclusivos.forEach((x) => s.delete(x));
      s.add(v);
    }
  } else respostas[q] = respostas[q] === v ? '' : v;
  mostrarPerguntas();
}

// --- Resultado ---

function classeNota(n) {
  return n < 30 ? 'critica' : n < 55 ? 'ruim' : n < 80 ? 'meia' : 'boa';
}

function mostrarResultado() {
  resultado = avaliar(pacotes, respostas);
  const r = resultado;
  const total = r.cenarios.length;
  $('data-relatorio').textContent = `· ${t('geradoEm')} ${new Date().toLocaleDateString(LOCALE[lingua()])}`;
  const nh = $('nota-hoje');
  nh.className = `nota ${classeNota(r.notaHoje)}`;
  nh.querySelector('b').textContent = r.notaHoje;
  $('nota-com').querySelector('b').textContent = r.notaCom;

  const alvo = pacotes.map((p) => p.id || p.arquivo).join(' + ');
  const setor = respostas.setor ? nomeSetor(respostas.setor) : '';
  $('sobre').textContent = [alvo || t('semPacoteCurto'), setor].filter(Boolean).join(' · ');

  const passam = r.passam;
  $('veredito').innerHTML = passam
    ? tr(`<em>${passam} de ${total}</em> ataques passam hoje.`, `<em>${passam} of ${total}</em> attacks work today.`, `<em>${passam} de ${total}</em> ataques pasan hoy.`)
    : r.dificultam
      ? tr(`Nenhum ataque passa livre, mas <em>${r.dificultam}</em> só são dificultados.`, `No attack runs free, but <em>${r.dificultam}</em> are only slowed down.`, `Ningún ataque pasa libre, pero <em>${r.dificultam}</em> solo se dificultan.`)
      : tr('Todos os ataques avaliados são barrados.', 'All assessed attacks are blocked.', 'Todos los ataques evaluados se bloquean.');
  const nAchados = r.achados.filter((a) => a.grav !== 'info').length;
  const partes = [];
  if (pacotes.length) partes.push(tr(`${nAchados} achados no pacote; ${r.fechados} deles são fechados por proteção em tempo de execução.`, `${nAchados} findings in the package; ${r.fechados} of them are closed by runtime protection.`, `${nAchados} hallazgos en el paquete; ${r.fechados} se cierran con protección en tiempo de ejecución.`));
  partes.push(tr(`Com RASP, a nota vai de ${r.notaHoje} para ${r.notaCom}.`, `With RASP, the score goes from ${r.notaHoje} to ${r.notaCom}.`, `Con RASP, la nota pasa de ${r.notaHoje} a ${r.notaCom}.`));
  if (r.restantes.length) partes.push(tr(`${r.restantes.length} ajuste(s) continuam sendo do código.`, `${r.restantes.length} fix(es) still belong in the code.`, `${r.restantes.length} ajuste(s) siguen siendo del código.`));
  $('detalhe').textContent = partes.join(' ');

  mostrarCenarios();
  mostrarAchados();
  mostrarProtecoes();
  mostrarConfig();
  trocarAba(abaAtual);
}

function nomesControles(ids) {
  return ids.map((id) => CONTROLE[id].nome()).join(', ');
}

function mostrarCenarios() {
  $('cenarios').innerHTML = resultado.cenarios.map((c) => {
    const cat = CENARIOS.find((x) => x.id === c.id);
    const marcas = [
      `<span class="selo ${c.hoje}">${esc(t(`st_${c.hoje}`))}</span>`,
      c.vivido ? `<span class="marca-sec vivido">${esc(t('vivido'))}</span>` : '',
      c.relevante && respostas.setor ? `<span class="marca-sec">${esc(t('relevante'))}</span>` : '',
    ].join('');
    return `<li class="cartao ${c.hoje}">
      <div class="selos">${marcas}</div>
      <h3>${esc(cat.nome())}</h3>
      <div class="duas">
        <div class="antes"><h4>${esc(t('comoHoje'))}</h4><p>${esc(cat.como())}</p></div>
        <div class="depois"><h4>${esc(t('comProtecao'))}</h4><p>${esc(cat.com())}</p></div>
      </div>
      ${c.fracos.length ? `<p class="resolve">${esc(t('fraco'))}: <b>${esc(nomesControles(c.fracos))}</b></p>` : ''}
    </li>`;
  }).join('');
}

function mostrarAchados() {
  const lista = resultado.achados;
  if (!pacotes.length) {
    $('filtros').innerHTML = '';
    $('achados').innerHTML = `<li class="vazio">${esc(t('semPacote'))}</li>`;
    return;
  }
  const contagem = Object.fromEntries(GRAVIDADES.map((g) => [g, lista.filter((a) => a.grav === g).length]));
  $('filtros').innerHTML = `<button class="filtro" data-grav="" aria-pressed="${filtroGrav.size === 0}">${esc(t('todos'))} <b>${lista.length}</b></button>` +
    GRAVIDADES.filter((g) => contagem[g]).map((g) => `<button class="filtro" data-grav="${g}" aria-pressed="${filtroGrav.has(g)}"><i class="${g}"></i>${esc(nomeGrav(g))} <b>${contagem[g]}</b></button>`).join('');
  const visiveis = filtroGrav.size ? lista.filter((a) => filtroGrav.has(a.grav)) : lista;
  const varias = new Set(pacotes.map((p) => p.plataforma)).size > 1;
  $('achados').innerHTML = visiveis.length ? visiveis.map((a) => {
    const cat = ACHADOS[a.id];
    const resolve = a.fecha
      ? `<p class="resolve">${esc(t('resolveCom'))}: <b>${esc(CONTROLE[a.fecha].nome())}</b></p>`
      : `<p class="resolve codigo"><b>${esc(t('correcaoCodigo'))}</b></p>`;
    return `<li class="cartao ${a.grav}">
      <div class="selos"><span class="selo ${a.grav}">${esc(nomeGrav(a.grav))}</span>${varias ? `<span class="marca-sec">${a.plataforma === 'ios' ? 'iOS' : 'Android'}</span>` : ''}</div>
      <h3>${esc(cat.titulo(a.p))}</h3>
      <p>${esc(cat.texto(a.p))}</p>
      ${a.declarado ? `<p class="aviso-decl">${esc(t('declarado'))}</p>` : ''}
      ${a.evid?.length ? `<ul class="evidencia">${a.evid.map((e) => `<li>${esc(e)}</li>`).join('')}</ul>` : ''}
      ${resolve}
      <p class="ref">${esc(cat.masvs)}</p>
    </li>`;
  }).join('') : `<li class="vazio">${esc(t('semAchados'))}</li>`;
}

function mostrarProtecoes() {
  const cab = `<thead><tr><th>${esc(t('colProtecao'))}</th><th>${esc(t('hoje'))}</th><th>${esc(t('comRasp'))}</th><th>${esc(t('colOrigem'))}</th><th>MASVS</th></tr></thead>`;
  const linhas = resultado.controles.map((c) => {
    const cat = CONTROLE[c.id];
    const evid = c.evid.length ? `<small>${esc(c.evid.slice(0, 3).join(' · '))}</small>` : '';
    return `<tr><td><b>${esc(cat.nome())}</b><small>${esc(cat.faz())}</small></td>
      <td><span class="selo ${c.nivel}">${esc(nomeNivel(c.nivel))}</span>${evid}</td>
      <td><span class="selo presente">${esc(nomeNivel('presente'))}</span></td>
      <td>${esc(t(`or_${c.origem}`))}</td>
      <td class="mono">${esc(cat.masvs)}</td></tr>`;
  }).join('');
  $('tabela-protecoes').innerHTML = cab + `<tbody>${linhas}</tbody>`;
}

let configs = [];

function mostrarConfig() {
  const plats = pacotes.length ? pacotes.map((p) => p.plataforma) : [...respostas.plataformas];
  const lista = plats.length ? plats : ['android'];
  configs = [...new Set(lista)].map((pl) => {
    const p = pacotes.find((x) => x.plataforma === pl);
    return pl === 'ios'
      ? { titulo: 'iOS · config.plist', arquivo: 'config.plist', texto: plistIos(p, respostas), tipo: 'application/x-plist' }
      : { titulo: 'Android · config.xml', arquivo: 'config.xml', texto: xmlAndroid(p, respostas), tipo: 'application/xml' };
  });
  $('configs').innerHTML = configs.map((c, i) => `<div class="config">
    <div class="config-cab"><h4>${esc(c.titulo)}</h4><span class="acoes"><button class="botao-sec" data-baixar="${i}">${esc(t('baixar'))}</button><button class="botao-sec" data-copiar="${i}">${esc(t('copiar'))}</button></span></div>
    <pre>${esc(c.texto)}</pre></div>`).join('');
}

function baixar(i) {
  const c = configs[i];
  const url = URL.createObjectURL(new Blob([c.texto], { type: c.tipo }));
  const a = document.createElement('a');
  a.href = url;
  a.download = c.arquivo;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function copiar(i, botao) {
  try {
    await navigator.clipboard.writeText(configs[i].texto);
    botao.textContent = t('copiado');
    setTimeout(() => { botao.textContent = t('copiar'); }, 1500);
  } catch { /* sem área de transferência */ }
}

function trocarAba(aba) {
  abaAtual = aba;
  for (const b of document.querySelectorAll('[data-aba]')) b.setAttribute('aria-selected', String(b.dataset.aba === aba));
  for (const a of ['cenarios', 'achados', 'protecoes', 'config']) $(`aba-${a}`).hidden = a !== aba;
}

// --- Exemplo ---

function bytesDoExemplo() {
  const bin = atob(EXEMPLO_APK);
  const b = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
  return b;
}

async function abrirExemplo() {
  respostas = respostasVazias();
  respostas.setor = 'banco';
  respostas.usuarios = 'g';
  respostas.dinheiro = 'sim';
  respostas.dados.add('documentos');
  respostas.incidentes.add('mao_fantasma');
  respostas.temos.add('root');
  respostas.temos.add('pinning');
  respostas.visibilidade = 'nao_sei';
  await lerArquivos([new File([bytesDoExemplo()], 'banco-exemplo.apk')]);
}

// --- Eventos ---

function iniciar() {
  definirLingua(linguaInicial());
  aplicarTextos();

  for (const b of document.querySelectorAll('[data-lingua]')) {
    b.addEventListener('click', () => {
      definirLingua(b.dataset.lingua);
      try { localStorage.setItem('rasp-lingua', b.dataset.lingua); } catch { /* sem localStorage */ }
      aplicarTextos();
    });
  }

  const soltar = $('soltar');
  const entrada = $('arquivo');
  soltar.addEventListener('click', (e) => { if (e.target.id !== 'escolher') entrada.click(); });
  $('escolher').addEventListener('click', (e) => { e.stopPropagation(); entrada.click(); });
  soltar.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); entrada.click(); } });
  entrada.addEventListener('change', () => { lerArquivos(entrada.files); entrada.value = ''; });
  soltar.addEventListener('dragover', (e) => { e.preventDefault(); soltar.classList.add('sobre'); });
  soltar.addEventListener('dragleave', () => soltar.classList.remove('sobre'));
  soltar.addEventListener('drop', (e) => { e.preventDefault(); soltar.classList.remove('sobre'); lerArquivos(e.dataTransfer.files); });

  $('so-questionario').addEventListener('click', () => { pacotes = []; mostrarPerguntas(); irPara('perguntas'); });
  $('exemplo').addEventListener('click', abrirExemplo);
  $('recomecar').addEventListener('click', recomecar);

  $('perguntas').addEventListener('click', (e) => {
    const b = e.target.closest('[data-q]');
    if (b) marcar(b.dataset.q, b.dataset.v);
  });
  $('ver-resultado').addEventListener('click', () => { mostrarResultado(); irPara('resultado'); });

  for (const b of document.querySelectorAll('[data-aba]')) b.addEventListener('click', () => trocarAba(b.dataset.aba));
  $('filtros').addEventListener('click', (e) => {
    const b = e.target.closest('[data-grav]');
    if (!b) return;
    const g = b.dataset.grav;
    if (!g) filtroGrav.clear();
    else if (filtroGrav.has(g)) filtroGrav.delete(g);
    else filtroGrav.add(g);
    mostrarAchados();
  });
  $('configs').addEventListener('click', (e) => {
    const b = e.target.closest('[data-baixar],[data-copiar]');
    if (!b) return;
    if (b.dataset.baixar !== undefined) baixar(Number(b.dataset.baixar));
    else copiar(Number(b.dataset.copiar), b);
  });
  $('imprimir').addEventListener('click', () => window.print());
}

iniciar();
