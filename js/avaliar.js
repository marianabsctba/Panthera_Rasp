// Junta pacotes e respostas: nível de cada proteção, nota hoje, nota com RASP e cenários.

import { CONTROLES, CONTROLE, NIVEIS, PESO_SETOR, CENARIOS } from './protecoes.js';
import { ACHADOS, GRAVIDADES, PESO_GRAV } from './achados.js';
import { DECLARADO } from './questionario.js';

const ORDEM = ['ausente', 'desconhecido', 'caseira', 'parcial', 'presente'];
const menor = (a, b) => (ORDEM.indexOf(a) <= ORDEM.indexOf(b) ? a : b);
const maior = (a, b) => (ORDEM.indexOf(a) >= ORDEM.indexOf(b) ? a : b);

export function avaliar(pacotes, respostas) {
  const respondeu = respostas.temos.size > 0;
  const declarado = {};
  for (const t of respostas.temos) {
    const d = DECLARADO[t];
    if (d) declarado[d[0]] = declarado[d[0]] ? maior(declarado[d[0]], d[1]) : d[1];
  }
  if (respostas.visibilidade === 'sim') declarado.visibilidade = maior(declarado.visibilidade || 'ausente', 'parcial');

  const controles = CONTROLES.map((c) => {
    let nivelPacote = null;
    let certeza = 'forte';
    const evid = [];
    for (const p of pacotes) {
      const x = p.controles[c.id];
      if (!x) continue;
      nivelPacote = nivelPacote ? menor(nivelPacote, x.nivel) : x.nivel;
      if (x.certeza === 'fraca') certeza = 'fraca';
      for (const e of x.evid) evid.push(pacotes.length > 1 ? `${p.plataforma}: ${e}` : e);
    }
    const dec = declarado[c.id];
    let nivel;
    let origem;
    if (nivelPacote && certeza === 'forte') { nivel = nivelPacote; origem = 'pacote'; }
    else if (nivelPacote && dec) { nivel = maior(nivelPacote, dec); origem = ORDEM.indexOf(dec) > ORDEM.indexOf(nivelPacote) ? 'declarado' : 'pacote'; }
    else if (nivelPacote) { nivel = nivelPacote; origem = 'pacote'; }
    else if (dec) { nivel = dec; origem = 'declarado'; }
    else { nivel = respondeu || respostas.visibilidade ? 'ausente' : 'desconhecido'; origem = 'nenhum'; }
    if (c.id === 'visibilidade' && !dec && respostas.visibilidade) { nivel = 'ausente'; origem = 'declarado'; }
    return { id: c.id, nivel, origem, evid: evid.slice(0, 6) };
  });
  const porId = Object.fromEntries(controles.map((c) => [c.id, c]));

  // Achados de todos os pacotes
  const achados = [];
  for (const p of pacotes) {
    for (const a of p.achados) {
      const cat = ACHADOS[a.id];
      if (!cat) continue;
      const grav = a.grav || cat.grav;
      const ausencia = /^sem_|^tela_aberta$/.test(a.id);
      const decl = ausencia && cat.fecha && declarado[cat.fecha];
      achados.push({ ...a, grav, fecha: cat.fecha, masvs: cat.masvs, plataforma: p.plataforma, declarado: Boolean(decl) });
    }
  }
  achados.sort((a, b) => GRAVIDADES.indexOf(a.grav) - GRAVIDADES.indexOf(b.grav));

  // Nota
  const multi = PESO_SETOR[respostas.setor] || {};
  let soma = 0;
  let total = 0;
  for (const c of CONTROLES) {
    const w = c.peso * (multi[c.id] || 1);
    total += w;
    soma += w * NIVEIS[porId[c.id].nivel];
  }
  const penal = (lista) => lista.reduce((s, a) => s + PESO_GRAV[a.grav], 0);
  const notaHoje = Math.max(3, Math.round((soma / total) * 100 - Math.min(8, penal(achados) * 0.15)));
  const restantes = achados.filter((a) => !a.fecha && a.grav !== 'info');
  const notaCom = Math.max(notaHoje, Math.round(100 - Math.min(30, penal(restantes) * 0.8)));

  // Cenários
  const cenarios = CENARIOS.map((c) => {
    const pior = Math.min(...c.precisa.map((id) => NIVEIS[porId[id].nivel]));
    const hoje = pior < 0.6 ? 'passa' : pior < 1 ? 'dificulta' : 'barrado';
    return {
      id: c.id,
      hoje,
      relevante: !respostas.setor || c.setores.includes(respostas.setor),
      vivido: Boolean(c.incidente && respostas.incidentes.has(c.incidente)),
      fracos: c.precisa.filter((id) => NIVEIS[porId[id].nivel] < 1),
    };
  });
  const peso = (x) => (x.vivido ? 0 : 1) + (x.relevante ? 0 : 2) + (x.hoje === 'passa' ? 0 : x.hoje === 'dificulta' ? 4 : 8);
  cenarios.sort((a, b) => peso(a) - peso(b));

  return {
    controles, porId, achados, cenarios, notaHoje, notaCom,
    passam: cenarios.filter((c) => c.hoje === 'passa').length,
    dificultam: cenarios.filter((c) => c.hoje === 'dificulta').length,
    restantes,
    fechados: achados.filter((a) => a.fecha).length,
  };
}

export function controleDe(id) {
  return CONTROLE[id];
}
