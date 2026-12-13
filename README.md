# Registrador de Refeições

Aplicativo mobile (Capacitor.js) **e desktop (Electron)** para registrar refeições, receber lembretes automáticos e acompanhar a qualidade da alimentação ao longo do tempo.

Criado para apoiar pessoas com **Diglofobia**, uma condição em que manter uma rotina alimentar regular ajuda a conter crises. O usuário registra a primeira refeição do dia e o app passa a avisar, no intervalo configurado, quando é hora de comer novamente. O histórico responde à pergunta central: *"eu estou me alimentando bem ou preciso de ajuda médica?"*.

## Status

MVP funcional na web, no Android e no desktop. O app foi compilado e **testado em um aparelho real** (Samsung Galaxy M23 5G, Android 14) — inclusive com os lembretes disparando pelo `AlarmManager`.

| Parte | Situação |
|---|---|
| Domínio (agendamento, métricas, configurações) | ✅ Implementado e testado |
| Persistência SQLite nativa + fallback web | ✅ Implementado |
| Notificações locais (Android, desktop e web) | ✅ Implementado e validado em aparelho real |
| Telas Registrar / Histórico / Ajustes | ✅ Implementado |
| Exportação CSV/JSON | ✅ Implementado |
| Ícone adaptativo, ícone legado e splash | ✅ Gerados via `@capacitor/assets` |
| Projeto Android (Capacitor) | ✅ Gerado e sincronizado |
| App desktop (Electron + bandeja do sistema) | ✅ Implementado |
| Instalador desktop | ✅ `pnpm electron:build` (electron-builder) |
| APK (debug) | ✅ Gerado e testado em aparelho real |

## Download

Os binários ficam na aba [**Releases**](https://github.com/Hyawa/Meal_Tracker/releases) do repositório:

| Plataforma | Arquivo |
|---|---|
| Android | `app-debug.apk` (instale com "Fontes desconhecidas" liberado) |
| Windows | `meal-tracker-0.1.0-win-x64.exe` (NSIS) |

> O APK é uma build **debug**, sem assinatura de distribuição — suficiente para testar no aparelho, mas não para publicar na Play Store.

## Funcionalidades

- **Registro rápido** de refeições (café da manhã, almoço, jantar ou lanche) com horário editável e observação opcional.
- **Lembretes inteligentes**: a partir da primeira refeição do dia, novos alarmes são calculados pelo intervalo escolhido (padrão: 3 horas).
- **Reagendamento real**: ao registrar, editar ou excluir uma refeição, os alarmes pendentes são recalculados a partir do último registro do dia.
- **Reset diário**: à meia-noite o estado do dia é zerado e o app espera a primeira refeição do novo dia. Nenhum alarme cruza a meia-noite.
- **Dashboard**: visão por semana, mês ou ano com gráfico de barras, mapa de calor, média diária, comparação com o período anterior, sequência de dias e alerta de saúde.
- **Classificação por dia**: insuficiente, no mínimo, ideal ou acima do recomendado, conforme os limites configurados.
- **Configurações**: intervalo entre refeições, teto de avisos por dia, mínimo e recomendado de refeições, ligar/desligar notificações, permissões, teste de notificação, exportação e limpeza dos dados.
- **Exportação** dos dados em CSV/JSON para compartilhar com um profissional de saúde.
- **Desktop**: mesmo app em janela nativa (Electron), com lembretes do sistema, minimizar para a bandeja e salvar exportações pelo diálogo do sistema.

## Regras de referência

| Item | Valor padrão |
|---|---|
| Intervalo entre refeições | 3 horas (180 minutos) |
| Mínimo diário | 3 refeições |
| Recomendado diário | 5 refeições |
| Teto de notificações por dia | 5 |

- O dia é sempre o **dia local** do aparelho (nunca UTC).
- Antes do primeiro registro do dia, nenhum alarme é agendado.
- O teto diário considera refeições registradas + alarmes pendentes.
- O alerta de saúde aparece após **3 dias consecutivos** abaixo do mínimo, sem contar o dia atual.

O aplicativo **não substitui orientação médica** — ele organiza os registros e sinaliza quando pode ser prudente procurar ajuda.

## Documentação

- [Plano de implementação](docs/PLAN.md)

## Stack

- **Runtime:** Node.js 24 LTS
- **Package manager:** pnpm 10+
- **App web:** React 19 + TypeScript + Vite
- **UI:** Tailwind CSS v4 + componentes no estilo shadcn/ui (Radix)
- **Empacotador mobile:** Capacitor 9 (Android primeiro)
- **Empacotador desktop:** Electron 45 + electron-builder
- **Banco de dados:** SQLite local (`@capacitor-community/sqlite`), com fallback para `localStorage` no navegador
- **Notificações:** `@capacitor/local-notifications` (Android), `Notification` do Electron (desktop) e Web Notifications API (navegador)
- **Ícone/splash:** SVGs em `resources/` → `@capacitor/assets`
- **Gráficos:** Recharts
- **Datas:** date-fns
- **Validação:** zod
- **Testes:** Vitest + Testing Library

Toda a lógica de negócio roda em TypeScript dentro do app. Não há servidor: os dados ficam apenas no dispositivo e o app funciona offline.

## Estrutura do projeto

```
meal-tracker/
├── docs/                    # plano de implementação
├── resources/               # SVGs do ícone/splash + PNGs gerados
├── scripts/                 # prepare-assets.mjs (SVG → PNG)
├── electron/                # processo principal e preload do Electron
├── src/
│   ├── domain/              # regras puras (agendamento, métricas, configurações)
│   ├── data/                # repositórios SQLite (nativo) e localStorage (web)
│   ├── services/            # notificações e sincronização de lembretes
│   ├── features/            # telas Registrar, Histórico e Ajustes
│   ├── components/          # componentes de UI reutilizáveis
│   ├── app/                 # provider global, layout e navegação
│   └── lib/                 # helpers de data, exportação e compartilhamento
├── android/                 # projeto nativo gerado pelo Capacitor
├── capacitor.config.ts
└── vite.config.ts
```

A separação entre `domain/` (puro, testável no Node) e `services/` (plugins nativos) é o ponto central do design.

## Pré-requisitos

- Node.js 24 LTS (testado também no Node 26)
- pnpm 10+ (com build scripts aprovados em `pnpm-workspace.yaml`)
- Para o Android: **JDK 21** (o Capacitor 9 gera o projeto com toolchain Java 21 — JDK 17 falha no Gradle), Android Studio/SDK e um emulador ou celular com depuração USB
- Para o desktop: nenhum SDK extra — o Electron baixa o Chromium na instalação

> O build Android exige Java. Sem o JDK instalado, a versão web e a desktop continuam funcionando.

## Começando

```bash
# instalar dependências
pnpm install

# rodar a versão web no navegador (http://localhost:5173)
pnpm dev

# typecheck, testes e build de produção
pnpm typecheck
pnpm test
pnpm build
```

### Scripts

| Comando | O que faz |
|---|---|
| `pnpm dev` | Servidor de desenvolvimento web |
| `pnpm build` | Typecheck + build de produção em `dist/` |
| `pnpm preview` | Pré-visualiza a build web |
| `pnpm typecheck` | Verificação de tipos com TypeScript |
| `pnpm test` | Executa a suíte de testes uma vez |
| `pnpm test:watch` | Testes em modo watch |
| `pnpm assets` | Gera ícones/splash Android e PNGs do Electron a partir de `resources/*.svg` |
| `pnpm cap:sync` | Build web + `cap sync` |
| `pnpm cap:android` | Abre o projeto no Android Studio |
| `pnpm electron:dev` | Vite + janela Electron com hot reload |
| `pnpm electron:start` | Build de produção + Electron local |
| `pnpm electron:build` | Instalador para o sistema atual (NSIS/portable, DMG ou AppImage) |

## Android

```bash
# após instalar JDK 21 e Android SDK
pnpm cap:sync          # build web + cap sync (nunca rode só "cap sync")
pnpm exec cap open android
```

No Android Studio, aguarde o Gradle sincronizar e rode o app em um emulador ou dispositivo.

Para gerar o APK pela linha de comando (sem abrir o Android Studio), aponte o `JAVA_HOME` para um JDK 21 e rode o wrapper:

```powershell
$env:JAVA_HOME = 'C:\Program Files\Android\Android Studio\jbr'   # ou outro JDK 21
cd android
.\gradlew.bat assembleDebug
# saída: android/app/build/outputs/apk/debug/app-debug.apk
```

> **Importante:** o `cap sync` copia `dist/` para `android/app/src/main/assets/public/`. Se o APK for gerado sem esse passo, o app abre e fica preso na splash para sempre, porque o WebView não tem nenhum HTML/JS para carregar. Sempre use `pnpm cap:sync` (que roda `pnpm build` antes) após qualquer alteração no código web.

### “O app abre e fica carregando para sempre” — causas verificadas

1. **Assets web ausentes** (causa mais comum): `dist/` é ignorado pelo Git e `android/app/src/main/assets/public/` também. Em um clone novo (ou depois de apagar `dist/`), o projeto Android não contém `index.html`; a splash nunca é dispensada. Solução: `pnpm cap:sync` antes de compilar.
2. **Armazenamento nativo travando**: a abertura espera o SQLite responder antes de mostrar a interface. A partir desta versão existe um limite de 12/15s com mensagem de erro e fallback para `localStorage`, então falhas aparecem em vez de um spinner eterno.
3. **Diálogo de permissão pendente**: a checagem de notificações acontecia antes da interface aparecer. Agora ela roda em segundo plano, depois que o app já está visível.
4. **WebView sem WebAssembly/JS** não é o caso aqui (o bundle não usa WASM); se o aparelho for muito antigo (Android < 8), o build mínimo atual já impede a instalação.
5. **Compilação com JDK errado**: o Gradle falha com `Cannot find a Java installation ... languageVersion=21`. Use um JDK 21 (o JBR do Android Studio serve) ou defina `org.gradle.java.home` em `android/gradle.properties`.

Para investigar em um aparelho conectado:

```bash
adb logcat -s Capacitor/Console:V Capacitor:V chromium:V
```

As mensagens `Falha ao iniciar o aplicativo` / `SQLite indisponível` aparecem no console do WebView e no logcat.

O `AndroidManifest.xml` já declara as permissões usadas:

- `POST_NOTIFICATIONS` (Android 13+)
- `SCHEDULE_EXACT_ALARM` / `USE_EXACT_ALARM` (alarmes exatos)
- `RECEIVE_BOOT_COMPLETED`, `WAKE_LOCK`, `VIBRATE`

O app pede a permissão de notificações na primeira abertura. Para alarmes exatos em Android 12+, use o botão **Permitir alarmes exatos** em Ajustes. Fabricantes como Xiaomi e Samsung podem atrasar notificações por causa da otimização de bateria — nesses casos, libere o app da otimização.

### “As notificações não chegam no Android” — checklist

Os lembretes são agendados pelo `@capacitor/local-notifications` e entregues pelo `AlarmManager`, mesmo com o app fechado. Quando nada aparece, a causa costuma ser uma destas:

1. **Permissão de notificações negada.** O Android 13+ exige `POST_NOTIFICATIONS` em tempo de execução. Abra **Ajustes → Status das notificações**. Se estiver “Bloqueada”, toque em **Permitir notificações** (o app também mostra esse atalho na tela Registrar). Sem a permissão, o plugin recusa o agendamento — e o app agora exibe o motivo em vez de falhar em silêncio.
2. **Alarmes exatos desativados.** Em Android 12+ o sistema pode recusar alarmes exatos. O app consulta essa permissão **antes** de agendar e, quando ela não existe, cai automaticamente para alarmes inexatos (que ainda disparam, mas podem atrasar). O botão **Alarmes exatos** em Ajustes abre a tela do sistema para liberar.
3. **Canal de notificação inexistente/antigo.** O canal `meal-reminders` é criado na primeira execução. Se a criação falhar, o app usa o canal padrão do plugin. Em último caso, desinstalar e reinstalar recria os canais.
4. **Economia de bateria agressiva (Xiaomi, Samsung, Oppo, Huawei).** Libere o app em “Sem restrições”/“Não otimizar bateria” e marque “Iniciar automaticamente”, se existir.
5. **Nenhum alarme pendente.** Em **Ajustes → Avisos agendados no sistema** deve aparecer um número maior que zero depois de registrar uma refeição. Se aparecer `0`, o agendamento foi recusado — o motivo aparece em vermelho na mesma tela.

### Correção aplicada na v0.1.0

Até esta versão, **nenhuma notificação era agendada no Android**, mesmo com todas as permissões concedidas. A causa não estava nas permissões: o serviço carregava o plugin por uma `async function` que retornava o próprio proxy do Capacitor. Como o proxy responde a **qualquer** propriedade (inclusive `then`), a promise tentava "aguardar" o plugin e rejeitava com:

```
"LocalNotifications.then()" is not implemented on android
```

O erro era engolido pelos `catch` e o app continuava mostrando "Próximo lembrete às …" sem nada agendado. A correção importa o plugin estaticamente (`src/services/notification.service.ts`) e há um teste de regressão simulando o proxy thenable. Se for mexer nesse fluxo, evite devolver `LocalNotifications` de dentro de funções assíncronas.

Para verificar no aparelho conectado:

```bash
adb shell dumpsys alarm | findstr com.mealtracker
adb shell dumpsys notification --noredact | findstr com.mealtracker
adb logcat -s Capacitor/LN:V Capacitor/LocalNotification:V
```

O ícone de notificação usado é `ic_stat_meal`, definido em `capacitor.config.ts` e em `android/app/src/main/res/drawable/`.

## Ícone e splash

O ícone é um SVG (garfo + colher sobre prato, no verde da marca) e vive em `resources/`:

| Arquivo | Uso |
|---|---|
| `resources/icon.svg` | Ícone completo (fundo + prato + talheres) |
| `resources/icon-foreground.svg` | Camada da frente do ícone adaptativo |
| `resources/icon-background.svg` | Camada de fundo do ícone adaptativo |
| `resources/splash.svg` / `splash-dark.svg` | Splash claro/escuro (2732×2732) |
| `resources/tray.svg` | Ícone da bandeja do Electron |

```bash
pnpm assets
```

O comando renderiza os SVGs em PNG (`scripts/prepare-assets.mjs`, usando `sharp`) e roda `@capacitor/assets` para gerar:

- `mipmap-*/ic_launcher*.png` e `ic_launcher.xml` (ícone adaptativo Android 8+);
- `drawable*/splash.png` claro e escuro;
- `resources/electron-icon.png` e `resources/tray.png` para o desktop.

Edite o SVG e rode `pnpm assets` novamente — nada de mexer nos arquivos gerados.

## Desktop (Electron)

```bash
pnpm electron:dev     # desenvolvimento com Vite + janela nativa
pnpm electron:start   # build de produção + Electron
pnpm electron:build   # instalador (NSIS + portable no Windows)
```

O app desktop usa o mesmo código web e o mesmo modelo de dados em `localStorage` (não há servidor). Os lembretes são agendados no **processo principal** do Electron (`electron/main.cjs`), com `Notification` nativa, e continuam funcionando com a janela minimizada — o botão de fechar esconde o app para a **bandeja do sistema**; use **Sair** no menu da bandeja para encerrar.

Outros detalhes:

- `electron/preload.cjs` expõe apenas uma API mínima via `contextBridge` (notificações e salvar arquivo), com `contextIsolation` e `sandbox` ligados.
- A exportação CSV/JSON abre o diálogo **Salvar como** do sistema.
- O ícone da janela e do instalador vem de `resources/electron-icon.png`.
- No Windows, notificações exigem o `AppUserModelId` (`app.setAppUserModelId`), já configurado; o instalador NSIS cria o atalho no Menu Iniciar, necessário para o Windows exibir os toasts.

## Dados e privacidade

- **Android:** SQLite local em `@capacitor-community/sqlite`.
- **Desktop:** `localStorage` dentro do perfil do Electron.
- **Navegador:** fallback automático em `localStorage` (útil para desenvolvimento e testes).
- Nenhum dado é enviado para servidores. A exportação gera um arquivo local e usa o compartilhamento do sistema.
- Em Ajustes é possível apagar todos os registros com confirmação.

## Testes

A suíte cobre as regras de agendamento e de métricas, que são funções puras:

```bash
pnpm test
```

## Limitações conhecidas

- O APK disponível é uma build **debug**, sem assinatura de distribuição (não serve para a Play Store).
- Alarmes exatos podem sofrer atraso em aparelhos com economia de bateria agressiva.
- Notificações na versão web funcionam apenas com a aba aberta e dependem da permissão do navegador.
- No desktop, os lembretes só disparam com o app em execução (inclusive minimizado na bandeja).
- A versão iOS não foi configurada (requer macOS ou CI).

## Próximos passos

- Assinar o APK (keystore de release) e gerar um AAB para distribuição.
- Ações na notificação ("Comi", "Adiar 15 min").
- Exportação em PDF para levar ao médico.
- Widget de próxima refeição.
- Iniciar com o sistema (desktop) e assinatura de código do instalador.
