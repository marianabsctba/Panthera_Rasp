// Achados que a leitura do pacote pode gerar.
// fecha: qual proteção de RASP resolve (null = correção no próprio código ou no build).

import { tr } from './i18n.js';

export const GRAVIDADES = ['critica', 'alta', 'media', 'baixa', 'info'];
export const PESO_GRAV = { critica: 12, alta: 6, media: 2.5, baixa: 1, info: 0 };

export function nomeGrav(g) {
  return {
    critica: tr('Crítica', 'Critical', 'Crítica'),
    alta: tr('Alta', 'High', 'Alta'),
    media: tr('Média', 'Medium', 'Media'),
    baixa: tr('Baixa', 'Low', 'Baja'),
    info: tr('Informação', 'Info', 'Información'),
  }[g];
}

const so = (p) => (p.plataforma === 'ios' ? 'iOS' : 'Android');

export const ACHADOS = {
  gadget_frida: {
    grav: 'critica', masvs: 'MASVS-RESILIENCE-2', fecha: 'adulteracao',
    titulo: () => tr('O pacote já traz um injetor de código', 'The package already ships a code injector', 'El paquete ya trae un inyector de código'),
    texto: () => tr('Há uma biblioteca do Frida dentro do app. Ou o build de teste foi para a frente, ou este pacote já foi adulterado. Qualquer pessoa pode controlar o app por fora.', 'There is a Frida library inside the app. Either a test build went out, or this package has already been tampered with. Anyone can drive the app from outside.', 'Hay una biblioteca de Frida dentro de la app. O salió un build de prueba, o este paquete ya fue manipulado. Cualquiera puede controlar la app desde fuera.'),
  },
  depuravel: {
    grav: 'critica', masvs: 'MASVS-RESILIENCE-4', fecha: null,
    titulo: () => tr('App liberado para depuração', 'App open to debugging', 'App abierta a depuración'),
    texto: () => tr('O manifesto marca o app como depurável. Qualquer pessoa com um cabo pausa o app, lê a memória e muda valores. Desligue no build de produção.', 'The manifest marks the app as debuggable. Anyone with a cable can pause it, read memory and change values. Turn it off in the release build.', 'El manifiesto marca la app como depurable. Cualquiera con un cable la pausa, lee la memoria y cambia valores. Desactívelo en el build de producción.'),
  },
  so_teste: {
    grav: 'alta', masvs: 'MASVS-CODE-4', fecha: null,
    titulo: () => tr('Pacote marcado como de teste', 'Package marked as test-only', 'Paquete marcado como de prueba'),
    texto: () => tr('A marca testOnly indica um build que não deveria chegar ao cliente.', 'The testOnly flag points to a build that should not reach customers.', 'La marca testOnly indica un build que no debería llegar al cliente.'),
  },
  cert_usuario: {
    grav: 'alta', masvs: 'MASVS-NETWORK-2', fecha: 'rede',
    titulo: () => tr('Confia em certificado instalado pelo usuário', 'Trusts user-installed certificates', 'Confía en certificados instalados por el usuario'),
    texto: () => tr('A configuração de rede aceita certificados que o próprio usuário instalou. Basta instalar o certificado de um proxy para ler todo o tráfego do app, sem root.', 'The network config accepts certificates the user installed. Installing a proxy certificate is enough to read all app traffic, no root needed.', 'La configuración de red acepta certificados que el usuario instaló. Basta instalar el certificado de un proxy para leer todo el tráfico, sin root.'),
  },
  texto_claro: {
    grav: 'alta', masvs: 'MASVS-NETWORK-1', fecha: null,
    titulo: () => tr('Permite tráfego sem criptografia', 'Allows unencrypted traffic', 'Permite tráfico sin cifrado'),
    texto: (p) => p.plataforma === 'ios'
      ? tr('O App Transport Security está liberado para qualquer conexão HTTP. Quem estiver na mesma rede lê e altera os dados.', 'App Transport Security is open to any HTTP connection. Anyone on the same network can read and change the data.', 'App Transport Security está abierto a cualquier conexión HTTP. Quien esté en la misma red lee y altera los datos.')
      : tr('O app aceita HTTP sem TLS. Quem estiver na mesma rede Wi-Fi lê e altera os dados.', 'The app accepts HTTP without TLS. Anyone on the same Wi-Fi can read and change the data.', 'La app acepta HTTP sin TLS. Quien esté en la misma Wi-Fi lee y altera los datos.'),
  },
  ats_excecao: {
    grav: 'media', masvs: 'MASVS-NETWORK-1', fecha: null,
    titulo: () => tr('Domínios com exceção de HTTP', 'Domains with HTTP exceptions', 'Dominios con excepción de HTTP'),
    texto: (p) => tr(`Estes domínios aceitam HTTP sem TLS: ${p.lista}.`, `These domains accept HTTP without TLS: ${p.lista}.`, `Estos dominios aceptan HTTP sin TLS: ${p.lista}.`),
  },
  sem_pinning: {
    grav: 'alta', masvs: 'MASVS-NETWORK-2', fecha: 'rede',
    titulo: () => tr('Sem pinagem de certificado', 'No certificate pinning', 'Sin pinning de certificado'),
    texto: () => tr('Não encontramos pinagem. Em aparelho com root, um proxy com certificado próprio abre toda a conversa entre o app e a API.', 'We found no pinning. On a rooted device, a proxy with its own certificate opens the whole conversation between the app and the API.', 'No encontramos pinning. En un dispositivo con root, un proxy con certificado propio abre toda la conversación entre la app y la API.'),
  },
  pinning_burlavel: {
    grav: 'media', masvs: 'MASVS-NETWORK-2', fecha: 'rede',
    titulo: () => tr('Pinagem existe, mas cai com um script', 'Pinning exists, but one script removes it', 'El pinning existe, pero cae con un script'),
    texto: () => tr('A pinagem está no código, sem proteção contra hooking. Scripts públicos de "unpinning" desligam a checagem em segundos.', 'Pinning lives in code with no protection against hooking. Public "unpinning" scripts switch the check off in seconds.', 'El pinning está en el código sin protección contra hooking. Scripts públicos de "unpinning" desactivan la verificación en segundos.'),
  },
  hostname_aberto: {
    grav: 'alta', masvs: 'MASVS-NETWORK-1', fecha: null,
    titulo: () => tr('Verificação de nome do servidor desligada', 'Server hostname check disabled', 'Verificación del nombre del servidor desactivada'),
    texto: () => tr('Há um verificador que aceita qualquer nome de servidor. Um certificado válido de qualquer site passa como se fosse o seu.', 'There is a verifier that accepts any hostname. A valid certificate from any site passes as yours.', 'Hay un verificador que acepta cualquier nombre de servidor. Un certificado válido de cualquier sitio pasa como el suyo.'),
  },
  sem_ofuscacao: {
    grav: 'alta', masvs: 'MASVS-RESILIENCE-3', fecha: 'ofuscacao',
    titulo: () => tr('Código legível como foi escrito', 'Code reads as it was written', 'Código legible tal como fue escrito'),
    texto: (p) => tr(`${p.pct}% das classes do app mantêm o nome original (ex.: ${p.ex}). Um descompilador gratuito mostra a lógica em minutos.`, `${p.pct}% of app classes keep their original names (e.g. ${p.ex}). A free decompiler shows the logic in minutes.`, `${p.pct}% de las clases de la app mantienen el nombre original (ej.: ${p.ex}). Un descompilador gratuito muestra la lógica en minutos.`),
  },
  ofuscacao_leve: {
    grav: 'media', masvs: 'MASVS-RESILIENCE-3', fecha: 'ofuscacao',
    titulo: () => tr('Só renomeação básica', 'Only basic renaming', 'Solo renombrado básico'),
    texto: () => tr('Os nomes de classe foram encurtados, mas textos, chaves e fluxo continuam legíveis. Renomear atrasa pouco quem já sabe o que procura.', 'Class names were shortened, but strings, keys and flow remain readable. Renaming barely slows someone who knows what to look for.', 'Los nombres de clase se acortaron, pero textos, claves y flujo siguen legibles. Renombrar retrasa poco a quien ya sabe qué busca.'),
  },
  js_legivel: {
    grav: 'alta', masvs: 'MASVS-RESILIENCE-3', fecha: 'ofuscacao',
    titulo: () => tr('Lógica em JavaScript aberta no pacote', 'JavaScript logic open in the package', 'Lógica en JavaScript abierta en el paquete'),
    texto: (p) => tr(`O arquivo ${p.arquivo} (${p.tam}) vai em texto claro. Basta descompactar o pacote para ler e alterar a lógica.`, `The file ${p.arquivo} (${p.tam}) ships as plain text. Unzipping the package is enough to read and change the logic.`, `El archivo ${p.arquivo} (${p.tam}) va en texto claro. Basta descomprimir el paquete para leer y alterar la lógica.`),
  },
  dart_desconhecido: {
    grav: 'info', masvs: 'MASVS-RESILIENCE-3', fecha: 'ofuscacao',
    titulo: () => tr('App Flutter: ofuscação do Dart não aparece no pacote', 'Flutter app: Dart obfuscation is not visible in the package', 'App Flutter: la ofuscación de Dart no se ve en el paquete'),
    texto: () => tr('O código Dart vai compilado. Sem a opção de ofuscação no build, nomes de funções e textos continuam legíveis para ferramentas próprias de Flutter.', 'Dart code ships compiled. Without the obfuscate build option, function names and strings stay readable to Flutter-specific tools.', 'El código Dart va compilado. Sin la opción de ofuscación en el build, nombres de funciones y textos siguen legibles para herramientas propias de Flutter.'),
  },
  segredo: {
    grav: 'alta', masvs: 'MASVS-STORAGE-1', fecha: null,
    titulo: () => tr('Chave ou credencial embutida', 'Embedded key or credential', 'Clave o credencial incrustada'),
    texto: (p) => tr(`Encontramos ${p.qtd} valor(es) com formato de chave (${p.tipos}). Confirme se são públicas e restritas; senão, troque e tire do app.`, `We found ${p.qtd} value(s) shaped like keys (${p.tipos}). Confirm they are public and restricted; otherwise rotate them and remove them from the app.`, `Encontramos ${p.qtd} valor(es) con formato de clave (${p.tipos}). Confirme si son públicas y restringidas; si no, cámbielas y sáquelas de la app.`),
  },
  integridade_caseira: {
    grav: 'media', masvs: 'MASVS-RESILIENCE-1', fecha: 'integridade',
    titulo: (p) => tr(`Detecção de ${p.plataforma === 'ios' ? 'jailbreak' : 'root'} caseira`, `Homemade ${p.plataforma === 'ios' ? 'jailbreak' : 'root'} detection`, `Detección casera de ${p.plataforma === 'ios' ? 'jailbreak' : 'root'}`),
    texto: () => tr('Há checagens por caminho de arquivo e nome de pacote. Ferramentas de ocultação já conhecem essas listas e um hook troca a resposta para "aparelho limpo".', 'There are checks by file path and package name. Hiding tools already know those lists, and one hook flips the answer to "clean device".', 'Hay verificaciones por ruta de archivo y nombre de paquete. Las herramientas de ocultación ya conocen esas listas y un hook cambia la respuesta a "dispositivo limpio".'),
  },
  sem_integridade: {
    grav: 'alta', masvs: 'MASVS-RESILIENCE-1', fecha: 'integridade',
    titulo: (p) => tr(`Nenhuma checagem de ${p.plataforma === 'ios' ? 'jailbreak' : 'root'}`, `No ${p.plataforma === 'ios' ? 'jailbreak' : 'root'} check`, `Ninguna verificación de ${p.plataforma === 'ios' ? 'jailbreak' : 'root'}`),
    texto: (p) => tr(`O app roda igual num ${so(p)} com controle total do atacante.`, `The app runs the same on an ${so(p)} device fully controlled by the attacker.`, `La app funciona igual en un ${so(p)} bajo control total del atacante.`),
  },
  safetynet: {
    grav: 'baixa', masvs: 'MASVS-RESILIENCE-1', fecha: 'integridade',
    titulo: () => tr('Usa uma checagem do Google já descontinuada', 'Uses a discontinued Google check', 'Usa una verificación de Google ya descontinuada'),
    texto: () => tr('A atestação SafetyNet foi descontinuada pelo Google. Se é a única defesa de integridade, ela não protege mais.', 'SafetyNet attestation was discontinued by Google. If it is the only integrity defense, it no longer protects.', 'La atestación SafetyNet fue descontinuada por Google. Si es la única defensa de integridad, ya no protege.'),
  },
  so_atestacao: {
    grav: 'media', masvs: 'MASVS-RESILIENCE-1', fecha: 'integridade',
    titulo: () => tr('Atestação no servidor, sem defesa no aparelho', 'Server attestation, no on-device defense', 'Atestación en el servidor, sin defensa en el dispositivo'),
    texto: (p) => tr(`O app usa ${p.qual}. Ajuda, mas é pontual e não vê o que acontece com o app em execução (hooking, overlay, depurador).`, `The app uses ${p.qual}. It helps, but it is point-in-time and does not see what happens to the running app (hooking, overlays, debuggers).`, `La app usa ${p.qual}. Ayuda, pero es puntual y no ve lo que pasa con la app en ejecución (hooking, overlay, depurador).`),
  },
  sem_instrumentacao: {
    grav: 'alta', masvs: 'MASVS-RESILIENCE-4', fecha: 'instrumentacao',
    titulo: () => tr('Nada impede injeção de código em execução', 'Nothing stops runtime code injection', 'Nada impide la inyección de código en ejecución'),
    texto: () => tr('Não há sinal de detecção de Frida ou hooking. Qualquer função do app pode ser reescrita enquanto ele roda.', 'There is no sign of Frida or hooking detection. Any app function can be rewritten while it runs.', 'No hay señal de detección de Frida o hooking. Cualquier función de la app puede reescribirse mientras se ejecuta.'),
  },
  instrumentacao_caseira: {
    grav: 'media', masvs: 'MASVS-RESILIENCE-4', fecha: 'instrumentacao',
    titulo: () => tr('Detecção de Frida caseira', 'Homemade Frida detection', 'Detección casera de Frida'),
    texto: () => tr('Há procura por nomes e portas conhecidas do Frida. Renomear o servidor ou trocar a porta já passa.', 'It looks for known Frida names and ports. Renaming the server or changing the port gets past it.', 'Busca nombres y puertos conocidos de Frida. Renombrar el servidor o cambiar el puerto ya la evade.'),
  },
  sem_depurador: {
    grav: 'media', masvs: 'MASVS-RESILIENCE-4', fecha: 'depuracao',
    titulo: () => tr('Sem detecção de depurador', 'No debugger detection', 'Sin detección de depurador'),
    texto: () => tr('O app não percebe quando alguém se conecta para pausar e inspecionar a execução.', 'The app does not notice when someone attaches to pause and inspect execution.', 'La app no detecta cuando alguien se conecta para pausar e inspeccionar la ejecución.'),
  },
  sem_emulador: {
    grav: 'media', masvs: 'MASVS-RESILIENCE-1', fecha: 'emulador',
    titulo: () => tr('Roda em emulador sem perceber', 'Runs on emulators without noticing', 'Funciona en emuladores sin notarlo'),
    texto: () => tr('Não há checagem de emulador. Fazendas de contas e testes automatizados de fraude rodam o app em escala.', 'There is no emulator check. Account farms and automated fraud tests run the app at scale.', 'No hay verificación de emulador. Las granjas de cuentas y pruebas automatizadas de fraude ejecutan la app a escala.'),
  },
  emulador_caseiro: {
    grav: 'baixa', masvs: 'MASVS-RESILIENCE-1', fecha: 'emulador',
    titulo: () => tr('Detecção de emulador caseira', 'Homemade emulator detection', 'Detección casera de emulador'),
    texto: () => tr('Há checagens por nomes de emulador conhecidos. Emuladores atuais trocam esses nomes com uma opção.', 'It checks for known emulator names. Current emulators change those names with one setting.', 'Verifica nombres de emuladores conocidos. Los emuladores actuales cambian esos nombres con una opción.'),
  },
  sem_adulteracao: {
    grav: 'alta', masvs: 'MASVS-RESILIENCE-2', fecha: 'adulteracao',
    titulo: () => tr('O app não confere se foi modificado', 'The app does not check if it was modified', 'La app no verifica si fue modificada'),
    texto: () => tr('Não encontramos checagem de assinatura nem de integridade. Um clone com código malicioso roda igual ao original.', 'We found no signature or integrity check. A clone with malicious code runs just like the original.', 'No encontramos verificación de firma ni de integridad. Un clon con código malicioso funciona igual que el original.'),
  },
  adulteracao_caseira: {
    grav: 'media', masvs: 'MASVS-RESILIENCE-2', fecha: 'adulteracao',
    titulo: () => tr('Checagem de assinatura no próprio código', 'Signature check in plain code', 'Verificación de firma en el propio código'),
    texto: () => tr('O app lê a própria assinatura, mas a checagem é uma função comum: quem clona o app apaga ou troca o resultado.', 'The app reads its own signature, but the check is an ordinary function: whoever clones the app deletes it or flips the result.', 'La app lee su propia firma, pero la verificación es una función común: quien clona la app la borra o cambia el resultado.'),
  },
  assinatura_v1: {
    grav: 'alta', masvs: 'MASVS-CODE-1', fecha: null,
    titulo: () => tr('Assinado só com o esquema antigo (v1)', 'Signed only with the old scheme (v1)', 'Firmado solo con el esquema antiguo (v1)'),
    texto: (p) => tr(`Sem assinatura v2 ou v3 e aceitando Android ${p.min}. Nessas versões dá para enxertar código sem quebrar a assinatura (falha Janus).`, `No v2 or v3 signature while accepting Android API ${p.min}. On those versions code can be grafted in without breaking the signature (Janus flaw).`, `Sin firma v2 o v3 y aceptando Android API ${p.min}. En esas versiones se puede injertar código sin romper la firma (falla Janus).`),
  },
  sistema_antigo: {
    grav: 'media', masvs: 'MASVS-CODE-3', fecha: null,
    titulo: () => tr('Aceita sistemas sem atualização de segurança', 'Accepts systems without security updates', 'Acepta sistemas sin actualizaciones de seguridad'),
    texto: (p) => tr(`Versão mínima aceita: ${p.min}. Aparelhos assim não recebem correção há anos e são os preferidos para root e malware.`, `Minimum supported version: ${p.min}. Such devices have not received fixes in years and are favorites for root and malware.`, `Versión mínima aceptada: ${p.min}. Esos dispositivos no reciben parches hace años y son los preferidos para root y malware.`),
  },
  backup: {
    grav: 'media', masvs: 'MASVS-STORAGE-2', fecha: null,
    titulo: () => tr('Dados do app saem no backup', 'App data leaves in backups', 'Los datos de la app salen en el backup'),
    texto: () => tr('O backup está liberado. Com um cabo, dá para copiar tokens e dados guardados pelo app sem root.', 'Backup is allowed. With a cable, tokens and stored app data can be copied without root.', 'El backup está habilitado. Con un cable se pueden copiar tokens y datos guardados sin root.'),
  },
  exportados: {
    grav: 'media', masvs: 'MASVS-PLATFORM-1', fecha: null,
    titulo: () => tr('Componentes abertos para outros apps', 'Components open to other apps', 'Componentes abiertos a otras apps'),
    texto: (p) => tr(`${p.qtd} componente(s) aceitam chamada de qualquer app instalado, sem permissão: ${p.lista}.`, `${p.qtd} component(s) accept calls from any installed app, with no permission: ${p.lista}.`, `${p.qtd} componente(s) aceptan llamadas de cualquier app instalada, sin permiso: ${p.lista}.`),
  },
  tela_aberta: {
    grav: 'media', masvs: 'MASVS-PLATFORM-3', fecha: 'tela',
    titulo: () => tr('Nenhuma defesa de tela encontrada', 'No screen defense found', 'Ninguna defensa de pantalla encontrada'),
    texto: () => tr('Não vimos proteção contra janela por cima, gravação ou espelhamento. É o caminho do golpe da mão fantasma e dos trojans bancários.', 'We saw no protection against overlays, recording or mirroring. That is the path of remote-access scams and banking trojans.', 'No vimos protección contra ventanas superpuestas, grabación o espejado. Es el camino de la estafa de acceso remoto y de los troyanos bancarios.'),
  },
  sem_pie: {
    grav: 'media', masvs: 'MASVS-CODE-4', fecha: null,
    titulo: () => tr('Binário sem endereço aleatório (PIE)', 'Binary without random addressing (PIE)', 'Binario sin dirección aleatoria (PIE)'),
    texto: () => tr('Sem PIE, o código carrega sempre no mesmo endereço, o que facilita explorar falhas de memória.', 'Without PIE, code always loads at the same address, which makes memory bugs easier to exploit.', 'Sin PIE, el código carga siempre en la misma dirección, lo que facilita explotar fallas de memoria.'),
  },
  binario_aberto: {
    grav: 'info', masvs: 'MASVS-RESILIENCE-3', fecha: 'ofuscacao',
    titulo: () => tr('Este é o binário que o atacante vê', 'This is the binary the attacker sees', 'Este es el binario que ve el atacante'),
    texto: () => tr('O executável está sem a cifra da loja. É o que se obtém em minutos de um aparelho com jailbreak: tudo o que esta análise leu, ele lê também.', 'The executable has no store encryption. That is what anyone gets in minutes from a jailbroken device: everything this analysis read, they read too.', 'El ejecutable no tiene el cifrado de la tienda. Es lo que se obtiene en minutos de un dispositivo con jailbreak: todo lo que este análisis leyó, él también lo lee.'),
  },
  rasp_terceiro: {
    grav: 'info', masvs: 'MASVS-RESILIENCE', fecha: null,
    titulo: () => tr('Já existe uma proteção em tempo de execução', 'A runtime protection is already present', 'Ya existe una protección en tiempo de ejecución'),
    texto: () => tr('Encontramos sinais de uma proteção comercial no app. As lacunas abaixo mostram o que ela não cobre ou o que está desligado.', 'We found signs of a commercial protection in the app. The gaps below show what it does not cover or what is switched off.', 'Encontramos señales de una protección comercial en la app. Las brechas abajo muestran lo que no cubre o lo que está apagado.'),
  },
};
