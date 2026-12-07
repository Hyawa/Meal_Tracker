# Registrador de Refeições

Aplicativo mobile (Capacitor.js) para registrar refeições, receber lembretes automáticos e acompanhar a qualidade da alimentação ao longo do tempo.

Criado para apoiar pessoas com **Diglofobia**, uma condição em que manter uma rotina alimentar regular ajuda a conter crises. O usuário registra a primeira refeição do dia e o app passa a avisar, no intervalo configurado, quando é hora de comer novamente. O histórico responde à pergunta central: *"eu estou me alimentando bem ou preciso de ajuda médica?"*.

## Status

MVP funcional na versão web. A plataforma Android já está gerada (`android/`) e sincronizada com os plugins, mas o **APK ainda não foi compilado** neste ambiente porque não há JDK/Android SDK instalados.

| Parte | Situação |
|---|---|
| Domínio (agendamento, métricas, configurações) | ✅ Implementado e testado |
| Persistência SQLite nativa + fallback web | ✅ Implementado |
| Notificações locais (Android e web) | ✅ Implementado |
| Telas Registrar / Histórico / Ajustes | ✅ Implementado |
| Exportação CSV/JSON | ✅ Implementado |
| Projeto Android (Capacitor) | ✅ Gerado, aguardando build |
| APK assinado | ⏳ Requer JDK 17 + Android SDK |

## Funcionalidades

- **Registro rápido** de refeições (café da manhã, almoço, jantar ou lanche) com horário editável e observação opcional.
- **Lembretes inteligentes**: a partir da primeira refeição do dia, novos alarmes são calculados pelo intervalo escolhido (padrão: 3 horas).
- **Reagendamento real**: ao registrar, editar ou excluir uma refeição, os alarmes pendentes são recalculados a partir do último registro do dia.
- **Reset diário**: à meia-noite o estado do dia é zerado e o app espera a primeira refeição do novo dia. Nenhum alarme cruza a meia-noite.
- **Dashboard**: visão por semana, mês ou ano com gráfico de barras, mapa de calor, média diária, comparação com o período anterior, sequência de dias e alerta de saúde.
- **Classificação por dia**: insuficiente, no mínimo, ideal ou acima do recomendado, conforme os limites configurados.
- **Configurações**: intervalo entre refeições, teto de avisos por dia, mínimo e recomendado de refeições, ligar/desligar notificações, permissões, teste de notificação, exportação e limpeza dos dados.
- **Exportação** dos dados em CSV/JSON para compartilhar com um profissional de saúde.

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
- **Empacotador:** Capacitor 9 (Android primeiro)
- **Banco de dados:** SQLite local (`@capacitor-community/sqlite`), com fallback para `localStorage` no navegador
- **Notificações:** `@capacitor/local-notifications`
- **Gráficos:** Recharts
- **Datas:** date-fns
- **Validação:** zod
- **Testes:** Vitest + Testing Library

Toda a lógica de negócio roda em TypeScript dentro do app. Não há servidor: os dados ficam apenas no dispositivo e o app funciona offline.

## Estrutura do projeto

```
meal-tracker/
├── docs/                    # plano de implementação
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

- Node.js 24 LTS
- pnpm 10+
- Para o Android: JDK 17, Android Studio/SDK e um emulador ou celular com depuração USB

> O build Android exige Java. Sem o JDK instalado, apenas a versão web funciona.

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
| `pnpm cap:sync` | Build web + `cap sync` |
| `pnpm cap:android` | Abre o projeto no Android Studio |

## Android

```bash
# após instalar JDK 17 e Android SDK
pnpm build
pnpm exec cap sync android
pnpm exec cap open android
```

No Android Studio, aguarde o Gradle sincronizar e rode o app em um emulador ou dispositivo.

O `AndroidManifest.xml` já declara as permissões usadas:

- `POST_NOTIFICATIONS` (Android 13+)
- `SCHEDULE_EXACT_ALARM` / `USE_EXACT_ALARM` (alarmes exatos)
- `RECEIVE_BOOT_COMPLETED`, `WAKE_LOCK`, `VIBRATE`

O app pede a permissão de notificações na primeira abertura. Para alarmes exatos em Android 12+, use o botão **Permitir alarmes exatos** em Ajustes. Fabricantes como Xiaomi e Samsung podem atrasar notificações por causa da otimização de bateria — nesses casos, libere o app da otimização.

O ícone de notificação usado é `ic_stat_meal`, definido em `capacitor.config.ts` e em `android/app/src/main/res/drawable/`.

## Dados e privacidade

- **Android:** SQLite local em `@capacitor-community/sqlite`.
- **Navegador:** fallback automático em `localStorage` (útil para desenvolvimento e testes).
- Nenhum dado é enviado para servidores. A exportação gera um arquivo local e usa o compartilhamento do sistema.
- Em Ajustes é possível apagar todos os registros com confirmação.

## Testes

A suíte cobre as regras de agendamento e de métricas, que são funções puras:

```bash
pnpm test
```

## Limitações conhecidas

- O APK ainda não foi gerado neste ambiente (JDK/Android SDK ausentes).
- Alarmes exatos podem sofrer atraso em aparelhos com economia de bateria agressiva.
- Notificações na versão web funcionam apenas com a aba aberta e dependem da permissão do navegador.
- A versão iOS não foi configurada (requer macOS ou CI).

## Próximos passos

- Gerar e testar o APK em dispositivo real.
- Ações na notificação ("Comi", "Adiar 15 min").
- Ícone e splash screen personalizados.
- Exportação em PDF para levar ao médico.
- Widget de próxima refeição.
