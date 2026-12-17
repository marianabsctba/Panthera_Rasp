// Perguntas do questionário. O que o pacote não mostra, o cliente conta.

import { tr } from './i18n.js';
import { SETORES, nomeSetor } from './protecoes.js';

export const PERGUNTAS = [
  {
    id: 'plataformas', multi: true, soSemPacote: true,
    texto: () => tr('Quais plataformas?', 'Which platforms?', '¿Qué plataformas?'),
    opcoes: () => [['android', 'Android'], ['ios', 'iOS']],
  },
  {
    id: 'setor', multi: false,
    texto: () => tr('Em que setor o app atua?', 'Which industry is the app in?', '¿En qué sector actúa la app?'),
    opcoes: () => SETORES.map((s) => [s, nomeSetor(s)]),
  },
  {
    id: 'usuarios', multi: false,
    texto: () => tr('Quantos usuários ativos por mês?', 'How many monthly active users?', '¿Cuántos usuarios activos por mes?'),
    opcoes: () => [['p', tr('Até 10 mil', 'Up to 10k', 'Hasta 10 mil')], ['m', tr('10 mil a 100 mil', '10k to 100k', '10 mil a 100 mil')], ['g', tr('100 mil a 1 milhão', '100k to 1M', '100 mil a 1 millón')], ['gg', tr('Mais de 1 milhão', 'Over 1M', 'Más de 1 millón')]],
  },
  {
    id: 'dinheiro', multi: false,
    texto: () => tr('O app movimenta valor?', 'Does the app move value?', '¿La app mueve valor?'),
    opcoes: () => [['sim', tr('Sim: Pix, pagamento, transferência ou saque', 'Yes: instant payments, transfers or withdrawals', 'Sí: pagos, transferencias o retiros')], ['pontos', tr('Pontos, cashback, cupons ou créditos', 'Points, cashback, coupons or credits', 'Puntos, cashback, cupones o créditos')], ['nao', tr('Não', 'No', 'No')]],
  },
  {
    id: 'dados', multi: true,
    texto: () => tr('Que dados sensíveis passam pelo app?', 'Which sensitive data goes through the app?', '¿Qué datos sensibles pasan por la app?'),
    opcoes: () => [['documentos', tr('Documentos e biometria', 'IDs and biometrics', 'Documentos y biometría')], ['saude', tr('Dados de saúde', 'Health data', 'Datos de salud')], ['cartao', tr('Cartão e dados bancários', 'Card and bank data', 'Tarjeta y datos bancarios')], ['localizacao', tr('Localização', 'Location', 'Ubicación')], ['nenhum', tr('Nenhum destes', 'None of these', 'Ninguno de estos')]],
  },
  {
    id: 'incidentes', multi: true,
    texto: () => tr('O que vocês já viram acontecer?', 'What have you already seen happen?', '¿Qué ya vieron ocurrir?'),
    opcoes: () => [['mao_fantasma', tr('Golpe com acesso remoto ou falso atendente', 'Remote-access or fake agent scam', 'Estafa con acceso remoto o falso agente')], ['contas_falsas', tr('Contas falsas em massa', 'Mass fake accounts', 'Cuentas falsas en masa')], ['app_falso', tr('App falso com a nossa marca', 'Fake app with our brand', 'App falsa con nuestra marca')], ['ato', tr('Tomada de conta, troca de chip', 'Account takeover, SIM swap', 'Toma de cuenta, cambio de chip')], ['api_abuso', tr('Abuso da API, robôs, scraping', 'API abuse, bots, scraping', 'Abuso de la API, bots, scraping')], ['nenhum', tr('Nada disso', 'None of that', 'Nada de eso')], ['nao_sei', tr('Não sabemos dizer', 'We cannot tell', 'No sabemos decir')]],
  },
  {
    id: 'temos', multi: true,
    texto: () => tr('O que o app já tem hoje?', 'What does the app already have today?', '¿Qué tiene la app hoy?'),
    opcoes: () => [['ofuscacao', tr('Ofuscação', 'Obfuscation', 'Ofuscación')], ['root', tr('Checagem de root ou jailbreak', 'Root or jailbreak check', 'Verificación de root o jailbreak')], ['frida', tr('Detecção de Frida ou hooking', 'Frida or hooking detection', 'Detección de Frida o hooking')], ['pinning', tr('Pinagem de certificado', 'Certificate pinning', 'Pinning de certificado')], ['emulador', tr('Bloqueio de emulador', 'Emulator blocking', 'Bloqueo de emulador')], ['tela', tr('Bloqueio de print e gravação', 'Screenshot and recording block', 'Bloqueo de captura y grabación')], ['atestacao', tr('Play Integrity ou App Attest', 'Play Integrity or App Attest', 'Play Integrity o App Attest')], ['monitoramento', tr('Telemetria de segurança do aparelho', 'Device security telemetry', 'Telemetría de seguridad del dispositivo')], ['nenhum', tr('Nada disso', 'None of that', 'Nada de eso')]],
  },
  {
    id: 'visibilidade', multi: false,
    texto: () => tr('Se alguém abrir o app com Frida num celular com root agora, vocês ficam sabendo?', 'If someone opened the app with Frida on a rooted phone right now, would you know?', 'Si alguien abriera la app con Frida en un móvil con root ahora, ¿se enterarían?'),
    opcoes: () => [['sim', tr('Sim, na hora', 'Yes, right away', 'Sí, al instante')], ['nao', tr('Não', 'No', 'No')], ['nao_sei', tr('Não sei', 'Not sure', 'No sé')]],
  },
];

export function respostasVazias() {
  return { plataformas: new Set(), setor: '', usuarios: '', dinheiro: '', dados: new Set(), incidentes: new Set(), temos: new Set(), visibilidade: '' };
}

// O que cada item de "temos" significa para as proteções.
export const DECLARADO = {
  ofuscacao: ['ofuscacao', 'caseira'],
  root: ['integridade', 'caseira'],
  frida: ['instrumentacao', 'caseira'],
  pinning: ['rede', 'parcial'],
  emulador: ['emulador', 'caseira'],
  tela: ['tela', 'caseira'],
  atestacao: ['integridade', 'parcial'],
  monitoramento: ['visibilidade', 'parcial'],
};
