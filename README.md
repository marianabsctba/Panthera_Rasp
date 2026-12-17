# Panthera Rasp

Avaliação de exposição de apps móveis que roda inteira no navegador. O cliente solta o APK, AAB ou IPA, responde oito perguntas de contexto e vê, em minutos, **quais ataques passam hoje** e **o que muda com proteção em tempo de execução (RASP)**. No fim sai um relatório para imprimir e o arquivo de configuração sugerido, pronto para o CLI de proteção.

Nada sai do navegador: a página não faz nenhuma conexão (`connect-src 'none'` na política de segurança de conteúdo). O pacote é lido aos pedaços, direto do arquivo, sem upload.

## O que ele lê

**Android (APK, AAB, XAPK/APKS)**

- Manifesto binário (AXML) e em protobuf (AAB): `debuggable`, `testOnly`, `allowBackup`, `usesCleartextTraffic`, SDK mínimo e alvo, componentes exportados sem permissão.
- Configuração de segurança de rede: certificados do usuário, tráfego sem TLS por domínio, `pin-set`.
- Bytecode (todas as `classes*.dex`): nomes de classe legíveis (ofuscação), checagens caseiras de root, Frida, emulador, depurador e assinatura, Play Integrity, SafetyNet, pinagem do OkHttp e TrustKit, verificador de hostname aberto, defesas de tela e acessibilidade, proteções comerciais já presentes.
- Stack: Flutter, React Native (bundle em texto ou Hermes), Cordova/Capacitor, Xamarin, Kotlin, Java.
- Assinatura: só v1 com SDK mínimo abaixo de 24 (falha Janus).
- Bibliotecas nativas: gadget do Frida embutido.
- Chaves e credenciais (AWS, Stripe, Slack, GitHub, Google API, chave privada), sempre mascaradas.

**iOS (IPA)**

- `Info.plist` binária ou XML: App Transport Security, versão mínima.
- Executável Mach-O (inclusive universal): PIE, cifra da loja (`cryptid`), bibliotecas.
- Textos do binário: checagens de jailbreak, Frida, depurador (`PT_DENY_ATTACH`), App Attest, pinagem (TrustKit, Alamofire), captura de tela.
- `main.jsbundle`, `www/` e frameworks embutidos.

## Como a nota sai

São 11 proteções que um RASP cobre (root e jailbreak, Frida e hooking, depurador, emulador e câmera virtual, adulteração e clone, ofuscação, pinagem e proxy, tela e overlay, robôs, chip e ligação, visibilidade em tempo real). Cada uma fica em um nível: ausente, não informado, caseira (burlável), parcial ou presente. O peso de cada proteção muda com o setor (banco pesa mais tela e chip; varejo pesa mais robôs e emulador).

- **Hoje**: média ponderada dos níveis, menos uma penalidade pelos achados do pacote.
- **Com RASP**: todas as proteções presentes, menos o que continua sendo do código (backup liberado, depurável, chave embutida, assinatura v1...). A ferramenta mostra isso de propósito: nem tudo se resolve com RASP, e dizer isso dá credibilidade.

O pacote manda quando há prova. Quando o pacote não mostra algo (FLAG_SECURE, por exemplo, não aparece no bytecode), vale o que o cliente declarou, e o achado avisa "vocês disseram que têm isto, mas não aparece no pacote".

Nove cenários de ataque (mão fantasma, Frida, interceptação da API, app clonado, fazenda de contas, engenharia reversa, troca de chip, robôs, ninguém fica sabendo) são marcados como **passa**, **dificulta** ou **barrado**, e sobem na lista quando são comuns no setor ou quando o cliente já viu acontecer.

## Configuração sugerida

- Android: `config.xml` no formato `madConfiguration` do CLI Android, com `mode` em `monitor`, pacote, stack, hosts de pinagem tirados do próprio app e proteções ligadas conforme setor e respostas.
- iOS: `config.plist` do CLI iOS, com as chaves de detecção, `crash` para as críticas e `hosts` de pinagem. Confira com o manual antes de usar.

## Limites

É análise estática e heurística: procura sinais, não executa o app. Uma checagem de root feita com nomes cifrados pode passar despercebida, e um texto solto pode parecer uma checagem. Por isso a tela fala em "não encontramos" e não em "não existe".

## Rodar e testar

```
npm run servir    # http://127.0.0.1:8646
npm run teste     # pacotes fabricados: APK, AAB, IPA, avaliação, configuração e textos
npm run exemplo   # refaz js/exemplo.js (banco fictício do botão de exemplo)
```

Sem dependências e sem build: JavaScript puro em módulos.

## Licença

MIT. A fonte Mr De Haviland segue a SIL Open Font License (`fontes/OFL-MrDeHaviland.txt`).
