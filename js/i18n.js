// Língua atual. Os textos são escritos com tr(pt, en, es) no momento de mostrar.

export const LINGUAS = ['pt', 'en', 'es'];
export const LOCALE = { pt: 'pt-BR', en: 'en', es: 'es' };

let atual = 'pt';

export function lingua() {
  return atual;
}

export function definirLingua(l) {
  if (LINGUAS.includes(l)) atual = l;
  return atual;
}

export function tr(pt, en, es) {
  if (atual === 'en') return en ?? pt;
  if (atual === 'es') return es ?? en ?? pt;
  return pt;
}
