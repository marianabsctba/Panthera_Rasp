// Catálogo: proteções que um RASP cobre, cenários de ataque e setores.

import { tr } from './i18n.js';

// Nível de cada proteção e o quanto ela vale na nota.
export const NIVEIS = {
  ausente: 0,
  desconhecido: 0.2,
  caseira: 0.35,
  parcial: 0.6,
  presente: 1,
};

export function nomeNivel(n) {
  return {
    ausente: tr('Ausente', 'Missing', 'Ausente'),
    desconhecido: tr('Não informado', 'Not stated', 'No informado'),
    caseira: tr('Caseira, burlável', 'Homemade, bypassable', 'Casera, evadible'),
    parcial: tr('Parcial', 'Partial', 'Parcial'),
    presente: tr('Presente', 'In place', 'Presente'),
  }[n];
}

export const CONTROLES = [
  {
    id: 'integridade', peso: 12, masvs: 'MASVS-RESILIENCE-1',
    android: ['rootDetection', 'customRomDetection', 'xposedDetection'],
    ios: ['jailbreak_detection', 'paranoid_detection'],
    nome: () => tr('Root e jailbreak', 'Root and jailbreak', 'Root y jailbreak'),
    faz: () => tr('Reconhece aparelho com root, jailbreak, ROM modificada e bootloader aberto, onde o atacante tem poder total sobre o app.', 'Recognizes rooted or jailbroken devices, modified ROMs and unlocked bootloaders, where the attacker has full power over the app.', 'Reconoce dispositivos con root, jailbreak, ROM modificada y bootloader abierto, donde el atacante tiene poder total sobre la app.'),
  },
  {
    id: 'instrumentacao', peso: 14, masvs: 'MASVS-RESILIENCE-4',
    android: ['memoryProtection', 'xposedDetection'],
    ios: ['instrumentation_detection', 'dobby_detection', 'qbdi_detection', 'memory_detection'],
    nome: () => tr('Frida e hooking', 'Frida and hooking', 'Frida y hooking'),
    faz: () => tr('Percebe ferramentas que injetam código no app em execução e reescrevem funções, como a checagem de biometria ou de root.', 'Notices tools that inject code into the running app and rewrite functions, such as the biometric or root check.', 'Detecta herramientas que inyectan código en la app en ejecución y reescriben funciones, como la verificación biométrica o de root.'),
  },
  {
    id: 'depuracao', peso: 6, masvs: 'MASVS-RESILIENCE-4',
    android: ['antiDebugging', 'adbDetection', 'developerModeDetection'],
    ios: ['debugger_detection', 'cable_detection'],
    nome: () => tr('Depurador', 'Debugger', 'Depurador'),
    faz: () => tr('Impede que alguém pause o app, leia a memória e altere valores no meio da execução.', 'Stops anyone from pausing the app, reading its memory and changing values mid-execution.', 'Impide pausar la app, leer su memoria y cambiar valores durante la ejecución.'),
  },
  {
    id: 'emulador', peso: 9, masvs: 'MASVS-RESILIENCE-1',
    android: ['emulatorDetection', 'virtualDisplayDetection', 'vcamDetection'],
    ios: ['simulator_detection', 'vcam_detection', 'vphone_detection'],
    nome: () => tr('Emulador e câmera virtual', 'Emulator and virtual camera', 'Emulador y cámara virtual'),
    faz: () => tr('Separa aparelho de verdade de emulador, nuvem de celulares e câmera virtual usada para enganar a prova de vida.', 'Tells real devices apart from emulators, phone farms and virtual cameras used to fool liveness checks.', 'Distingue dispositivos reales de emuladores, granjas de móviles y cámaras virtuales usadas para engañar la prueba de vida.'),
  },
  {
    id: 'adulteracao', peso: 12, masvs: 'MASVS-RESILIENCE-2',
    android: ['antiTampering', 'appCloneDetection', 'sideloadDetection'],
    ios: ['tamper_detection', 'SVCTampering_detection'],
    nome: () => tr('Adulteração e clone', 'Tampering and cloning', 'Manipulación y clon'),
    faz: () => tr('O app confere a própria assinatura e integridade e se recusa a rodar quando foi modificado, clonado ou instalado fora da loja.', 'The app checks its own signature and integrity and refuses to run when modified, cloned or installed outside the store.', 'La app verifica su propia firma e integridad y se niega a ejecutarse si fue modificada, clonada o instalada fuera de la tienda.'),
  },
  {
    id: 'ofuscacao', peso: 8, masvs: 'MASVS-RESILIENCE-3',
    android: ['bundleObfuscation', 'antiAnalysis'],
    ios: ['string_obfuscation', 'cfg_obfuscation'],
    nome: () => tr('Ofuscação', 'Obfuscation', 'Ofuscación'),
    faz: () => tr('Embaralha nomes, textos e fluxo do código para que ler a lógica do app custe semanas em vez de minutos.', 'Scrambles names, strings and code flow so reading the app logic costs weeks instead of minutes.', 'Mezcla nombres, textos y flujo del código para que leer la lógica cueste semanas en lugar de minutos.'),
  },
  {
    id: 'rede', peso: 11, masvs: 'MASVS-NETWORK-2',
    android: ['certificatePinning', 'proxyDetection'],
    ios: ['ssl_pinning_detection', 'proxy_detection'],
    nome: () => tr('Pinagem e proxy', 'Pinning and proxy', 'Pinning y proxy'),
    faz: () => tr('Só conversa com o servidor verdadeiro e percebe proxy e VPN de interceptação, mesmo quando tentam desligar a pinagem.', 'Talks only to the real server and notices interception proxies and VPNs, even when someone tries to switch pinning off.', 'Solo habla con el servidor real y detecta proxies y VPN de interceptación, aunque intenten desactivar el pinning.'),
  },
  {
    id: 'tela', peso: 10, masvs: 'MASVS-PLATFORM-3',
    android: ['screenProtection', 'antiMalware'],
    ios: ['screenshot_detection', 'mirror_detection', 'screencaching_detection'],
    nome: () => tr('Tela, overlay e acessibilidade', 'Screen, overlay and accessibility', 'Pantalla, overlay y accesibilidad'),
    faz: () => tr('Bloqueia captura e espelhamento da tela, janelas falsas por cima do app e apps que leem o que o cliente digita.', 'Blocks screen capture and mirroring, fake windows on top of the app and apps that read what the customer types.', 'Bloquea captura y espejado de pantalla, ventanas falsas sobre la app y apps que leen lo que el cliente escribe.'),
  },
  {
    id: 'automacao', peso: 6, masvs: 'MASVS-RESILIENCE-4',
    android: ['autoClickerDetection', 'rateLimit'],
    ios: ['auto_touch_detection', 'ratelimit'],
    nome: () => tr('Robôs e auto-clique', 'Bots and auto-clickers', 'Bots y autoclic'),
    faz: () => tr('Percebe toques automáticos e limita a quantidade de chamadas, cortando robôs de cadastro, de cupom e de fila.', 'Notices automated taps and limits request rates, cutting sign-up, coupon and queue bots.', 'Detecta toques automáticos y limita la cantidad de llamadas, cortando bots de registro, cupones y colas.'),
  },
  {
    id: 'conta', peso: 6, masvs: 'MASVS-AUTH',
    android: ['antiSimSwap', 'passwordlessDetection', 'locationSpoofingDetection'],
    ios: ['sim_detection', 'call_detection', 'passcode_detection', 'stolen_device_detection'],
    nome: () => tr('Chip, ligação e aparelho', 'SIM, calls and device', 'Chip, llamada y dispositivo'),
    faz: () => tr('Sinaliza troca de chip, ligação ativa durante a operação (golpe do falso gerente), aparelho sem senha e localização falsa.', 'Flags SIM swaps, an active call during the operation (fake bank agent scam), devices without a passcode and fake locations.', 'Señala cambio de chip, llamada activa durante la operación (estafa del falso gerente), dispositivo sin clave y ubicación falsa.'),
  },
  {
    id: 'visibilidade', peso: 6, masvs: 'MASVS-RESILIENCE',
    android: [], ios: [],
    nome: () => tr('Visibilidade em tempo real', 'Real-time visibility', 'Visibilidad en tiempo real'),
    faz: () => tr('Cada tentativa vira evento num painel: qual ameaça, em que aparelho, com que gravidade. Dá para medir antes de bloquear.', 'Every attempt becomes an event on a dashboard: which threat, on which device, how severe. You can measure before you block.', 'Cada intento se vuelve un evento en un panel: qué amenaza, en qué dispositivo, con qué gravedad. Se puede medir antes de bloquear.'),
  },
];

export const CONTROLE = Object.fromEntries(CONTROLES.map((c) => [c.id, c]));

export const SETORES = ['banco', 'pagamentos', 'seguros', 'saude', 'varejo', 'mobilidade', 'governo', 'jogos', 'outro'];

export function nomeSetor(s) {
  return {
    banco: tr('Banco ou fintech', 'Bank or fintech', 'Banco o fintech'),
    pagamentos: tr('Pagamentos e carteira', 'Payments and wallet', 'Pagos y billetera'),
    seguros: tr('Seguros e previdência', 'Insurance and pensions', 'Seguros y pensiones'),
    saude: tr('Saúde', 'Healthcare', 'Salud'),
    varejo: tr('Varejo e e-commerce', 'Retail and e-commerce', 'Retail y e-commerce'),
    mobilidade: tr('Mobilidade e delivery', 'Mobility and delivery', 'Movilidad y delivery'),
    governo: tr('Governo e serviços públicos', 'Government and public services', 'Gobierno y servicios públicos'),
    jogos: tr('Jogos e apostas', 'Games and betting', 'Juegos y apuestas'),
    outro: tr('Outro', 'Other', 'Otro'),
  }[s];
}

// Quanto cada proteção pesa a mais em cada setor.
export const PESO_SETOR = {
  banco: { tela: 1.6, conta: 1.7, instrumentacao: 1.2, adulteracao: 1.2 },
  pagamentos: { tela: 1.5, conta: 1.5, instrumentacao: 1.2, emulador: 1.2 },
  seguros: { conta: 1.3, emulador: 1.2, tela: 1.2 },
  saude: { rede: 1.3, tela: 1.3, ofuscacao: 1.2 },
  varejo: { automacao: 1.8, emulador: 1.4, rede: 1.1 },
  mobilidade: { emulador: 1.5, conta: 1.4, automacao: 1.4 },
  governo: { adulteracao: 1.4, rede: 1.2, emulador: 1.2 },
  jogos: { adulteracao: 1.5, instrumentacao: 1.3, automacao: 1.6, emulador: 1.3 },
  outro: {},
};

export const CENARIOS = [
  {
    id: 'mao_fantasma', precisa: ['tela', 'conta'], setores: ['banco', 'pagamentos', 'seguros'], incidente: 'mao_fantasma',
    nome: () => tr('Golpe da mão fantasma', 'Ghost-hand remote access scam', 'Estafa de la mano fantasma'),
    como: () => tr('Por telefone, o falso atendente convence o cliente a instalar um app de "suporte" com acessibilidade ou acesso remoto. Depois vê a tela, digita no lugar dele e faz o Pix com o aparelho legítimo, que passa em qualquer checagem de dispositivo conhecido.', 'Over the phone, a fake agent convinces the customer to install a "support" app with accessibility or remote access. Then they watch the screen, type on the customer\'s behalf and send the payment from the legitimate device, which passes every known-device check.', 'Por teléfono, el falso agente convence al cliente de instalar una app de "soporte" con accesibilidad o acceso remoto. Luego ve la pantalla, escribe en su lugar y hace la transferencia desde el dispositivo legítimo, que pasa cualquier verificación de dispositivo conocido.'),
    com: () => tr('O app percebe o serviço de acessibilidade suspeito, a janela por cima, o espelhamento de tela e a ligação ativa, e encerra ou avisa antes da transação.', 'The app notices the suspicious accessibility service, the overlay, screen mirroring and the active call, and closes or warns before the transaction.', 'La app detecta el servicio de accesibilidad sospechoso, la ventana superpuesta, el espejado de pantalla y la llamada activa, y cierra o avisa antes de la transacción.'),
  },
  {
    id: 'frida', precisa: ['integridade', 'instrumentacao', 'depuracao'], setores: ['banco', 'pagamentos', 'jogos', 'seguros', 'governo'], incidente: null,
    nome: () => tr('Desligar as regras do app no próprio aparelho', 'Switching off the app rules on the device itself', 'Apagar las reglas de la app en el propio dispositivo'),
    como: () => tr('Num celular com root ou jailbreak, o atacante injeta Frida e reescreve funções: a checagem de root passa a dizer "não", a biometria responde "ok", o limite de valor some. Há scripts prontos e públicos para isso.', 'On a rooted or jailbroken phone, the attacker injects Frida and rewrites functions: the root check now says "no", biometrics answer "ok", the amount limit disappears. Ready-made public scripts exist for this.', 'En un móvil con root o jailbreak, el atacante inyecta Frida y reescribe funciones: la verificación de root dice "no", la biometría responde "ok", el límite de monto desaparece. Hay scripts públicos listos para esto.'),
    com: () => tr('Root, jailbreak, injeção de código e depurador são vistos na abertura e durante o uso; o app fecha antes de o script agir.', 'Root, jailbreak, code injection and debuggers are seen at launch and during use; the app closes before the script acts.', 'Root, jailbreak, inyección de código y depurador se detectan al abrir y durante el uso; la app se cierra antes de que actúe el script.'),
  },
  {
    id: 'mitm', precisa: ['rede', 'instrumentacao'], setores: ['banco', 'pagamentos', 'saude', 'varejo', 'mobilidade', 'governo', 'seguros', 'jogos', 'outro'], incidente: 'api_abuso',
    nome: () => tr('Ler e alterar o tráfego da API', 'Reading and changing API traffic', 'Leer y alterar el tráfico de la API'),
    como: () => tr('Com um proxy e um certificado próprio instalado, o atacante vê cada chamada em texto claro, mapeia a API inteira e reenvia pedidos alterados. Se houver pinagem sem proteção contra hooking, um script universal desliga a pinagem.', 'With a proxy and their own certificate installed, the attacker sees every call in plain text, maps the whole API and replays modified requests. If pinning has no protection against hooking, a universal script switches it off.', 'Con un proxy y un certificado propio instalado, el atacante ve cada llamada en texto claro, mapea toda la API y reenvía pedidos alterados. Si el pinning no tiene protección contra hooking, un script universal lo desactiva.'),
    com: () => tr('A pinagem fica protegida contra hooking e o proxy de interceptação é detectado: a conversa com o servidor não abre.', 'Pinning is protected against hooking and the interception proxy is detected: the conversation with the server stays closed.', 'El pinning queda protegido contra hooking y el proxy de interceptación se detecta: la conversación con el servidor no se abre.'),
  },
  {
    id: 'clone', precisa: ['adulteracao', 'ofuscacao'], setores: ['banco', 'pagamentos', 'governo', 'varejo', 'jogos', 'seguros', 'saude', 'mobilidade', 'outro'], incidente: 'app_falso',
    nome: () => tr('App falso com a sua marca', 'Fake app with your brand', 'App falsa con su marca'),
    como: () => tr('O atacante baixa o seu app, coloca código que rouba senha e token, assina de novo e espalha por link, SMS ou loja paralela. Para o cliente, é o app de sempre.', 'The attacker downloads your app, adds code that steals passwords and tokens, re-signs it and spreads it by link, SMS or third-party store. To the customer, it is the same old app.', 'El atacante descarga su app, agrega código que roba contraseñas y tokens, la firma de nuevo y la distribuye por enlace, SMS o tienda paralela. Para el cliente, es la app de siempre.'),
    com: () => tr('O app confere a própria assinatura e a integridade do código e não roda modificado, clonado ou instalado fora da loja.', 'The app checks its own signature and code integrity and does not run when modified, cloned or installed outside the store.', 'La app verifica su firma y la integridad del código y no se ejecuta modificada, clonada o instalada fuera de la tienda.'),
  },
  {
    id: 'fazenda', precisa: ['emulador', 'automacao'], setores: ['varejo', 'mobilidade', 'jogos', 'banco', 'pagamentos'], incidente: 'contas_falsas',
    nome: () => tr('Fazenda de contas falsas', 'Fake account farm', 'Granja de cuentas falsas'),
    como: () => tr('Centenas de emuladores e celulares virtuais rodam o app em paralelo para abrir contas laranja, abusar de cupom de primeira compra e passar a prova de vida com câmera virtual.', 'Hundreds of emulators and virtual phones run the app in parallel to open mule accounts, abuse first-purchase coupons and pass liveness checks with a virtual camera.', 'Cientos de emuladores y móviles virtuales ejecutan la app en paralelo para abrir cuentas mula, abusar de cupones de primera compra y pasar la prueba de vida con cámara virtual.'),
    com: () => tr('Emulador, display virtual, câmera virtual e toque automático são detectados no aparelho, antes do cadastro chegar ao servidor.', 'Emulators, virtual displays, virtual cameras and automated taps are detected on the device, before the sign-up reaches the server.', 'Emulador, pantalla virtual, cámara virtual y toque automático se detectan en el dispositivo, antes de que el registro llegue al servidor.'),
  },
  {
    id: 'reversa', precisa: ['ofuscacao'], setores: ['banco', 'pagamentos', 'jogos', 'saude', 'governo', 'varejo', 'seguros', 'mobilidade', 'outro'], incidente: null,
    nome: () => tr('Copiar a lógica e achar segredos', 'Copying the logic and finding secrets', 'Copiar la lógica y encontrar secretos'),
    como: () => tr('Com um descompilador gratuito, em minutos se lê o código quase como foi escrito: regras de negócio, endpoints escondidos, chaves e a própria lógica de segurança, que vira um mapa para burlar.', 'With a free decompiler, the code reads almost as written within minutes: business rules, hidden endpoints, keys and the security logic itself, which becomes a map to bypass it.', 'Con un descompilador gratuito, en minutos se lee el código casi como fue escrito: reglas de negocio, endpoints ocultos, claves y la propia lógica de seguridad, que se vuelve un mapa para evadirla.'),
    com: () => tr('Nomes, textos e fluxo do código ficam embaralhados e as rotinas de proteção ficam escondidas, multiplicando o custo da análise.', 'Names, strings and code flow are scrambled and protection routines are hidden, multiplying the cost of analysis.', 'Nombres, textos y flujo del código quedan mezclados y las rutinas de protección ocultas, multiplicando el costo del análisis.'),
  },
  {
    id: 'sim_swap', precisa: ['conta'], setores: ['banco', 'pagamentos', 'seguros', 'governo', 'mobilidade'], incidente: 'ato',
    nome: () => tr('Tomada de conta com troca de chip', 'Account takeover via SIM swap', 'Toma de cuenta con cambio de chip'),
    como: () => tr('O criminoso transfere o número da vítima para um chip dele, recebe o SMS de recuperação e entra na conta em outro aparelho, ou age enquanto a vítima está numa ligação com o falso gerente.', 'The criminal moves the victim\'s number to their own SIM, receives the recovery SMS and logs into the account on another device, or acts while the victim is on a call with a fake bank agent.', 'El delincuente transfiere el número de la víctima a un chip suyo, recibe el SMS de recuperación y entra en la cuenta desde otro dispositivo, o actúa mientras la víctima está en una llamada con el falso gerente.'),
    com: () => tr('Troca de chip recente, ligação ativa e aparelho sem senha viram sinal no app e no painel, para segurar a operação ou pedir uma prova a mais.', 'A recent SIM swap, an active call and a device without a passcode become signals in the app and on the dashboard, to hold the operation or ask for extra proof.', 'Cambio de chip reciente, llamada activa y dispositivo sin clave se vuelven señales en la app y en el panel, para retener la operación o pedir una prueba adicional.'),
  },
  {
    id: 'robos', precisa: ['automacao'], setores: ['varejo', 'jogos', 'mobilidade'], incidente: 'api_abuso',
    nome: () => tr('Robôs de clique e de chamadas', 'Click and request bots', 'Bots de clic y de llamadas'),
    como: () => tr('Auto-clique e scripts repetem ações em velocidade que nenhuma pessoa alcança: esgotam estoque, pegam todas as vagas, farmam recompensa e derrubam a promoção.', 'Auto-clickers and scripts repeat actions at speeds no person can reach: they drain stock, grab every slot, farm rewards and kill the promotion.', 'El autoclic y los scripts repiten acciones a velocidades que ninguna persona alcanza: agotan stock, toman todos los cupos, acumulan recompensas y arruinan la promoción.'),
    com: () => tr('Toque automático é detectado e cada endpoint ganha limite de chamadas no próprio app.', 'Automated taps are detected and each endpoint gets a request limit inside the app itself.', 'El toque automático se detecta y cada endpoint recibe un límite de llamadas dentro de la propia app.'),
  },
  {
    id: 'cego', precisa: ['visibilidade'], setores: SETORES, incidente: null,
    nome: () => tr('Ninguém fica sabendo', 'Nobody finds out', 'Nadie se entera'),
    como: () => tr('Tudo acima acontece no aparelho do atacante, longe do servidor. Sem telemetria do lado do app, a empresa só descobre pelo prejuízo, pela reclamação ou pela imprensa.', 'Everything above happens on the attacker\'s device, far from the server. Without telemetry on the app side, the company only finds out from the loss, the complaint or the press.', 'Todo lo anterior ocurre en el dispositivo del atacante, lejos del servidor. Sin telemetría del lado de la app, la empresa solo se entera por la pérdida, la queja o la prensa.'),
    com: () => tr('Cada detecção vira evento com tipo de ameaça, gravidade, modelo e versão do aparelho. Dá para começar só medindo, sem bloquear ninguém.', 'Every detection becomes an event with threat type, severity, device model and OS version. You can start by just measuring, without blocking anyone.', 'Cada detección se vuelve un evento con tipo de amenaza, gravedad, modelo y versión del dispositivo. Se puede empezar solo midiendo, sin bloquear a nadie.'),
  },
];
