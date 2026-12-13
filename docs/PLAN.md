# Plano de Implementação — Registrador de Refeições (Capacitor.js)

## 1. Visão geral

Aplicativo mobile para registro de refeições com lembretes automáticos e um dashboard de histórico que permite ao usuário avaliar se sua alimentação está adequada ao longo da semana, do mês ou do ano.

O problema: pessoas com **Diglofobia** precisam manter uma rotina de alimentação regular para conter crises. O aplicativo registra cada refeição, dispara alarmes a partir da primeira refeição do dia e apresenta dados que ajudam a decidir se é necessário procurar orientação médica.

**Decisão de arquitetura:** não há servidor. Toda a lógica roda em TypeScript dentro do app, com SQLite local. Funciona offline e os dados ficam no celular.

---

## 2. Regras de negócio

| Regra | Comportamento |
|---|---|
| Dia = 24h locais | A virada às `00:01` zera o estado do dia. Nenhum alarme atravessa a meia-noite. |
| Ponto de partida | O **primeiro registro do dia**. Antes dele, o app não agenda nada. |
| Intervalo | Configurável, padrão **180 min (3h)**. É a única regra fixa. |
| Reagendamento | A cada novo registro, o próximo alarme = `horário do registro + intervalo`. |
| Teto diário | `max_meals_per_day`, configurável, padrão **5**. |
| Referência de saúde | Mínimo **3** refeições/dia, recomendado **5** — nem mais nem menos. |
| Persistência | **SQLite local**, sem servidor. Toda a lógica em **TypeScript dentro do app**. |

### Exemplo de agendamento

Com intervalo de 3h e teto de 5:

1. Usuário registra às **07:00** → agenda 10h, 13h, 16h, 19h.
2. Usuário registra às **10:15** → o app cancela os pendentes e reagenda 13:15, 16:15, 19:15.
3. Usuário registra às **18:00** → agenda 21h, desde que ainda seja o mesmo dia.
4. Às **00:01** → estado zerado; o app espera a próxima primeira refeição do novo dia.

---

## 3. Stack e justificativas

| Camada | Escolha | Justificativa |
|---|---|---|
| Runtime | **Node.js 24 LTS** | Versão LTS estável; evita incompatibilidades do Node 26 "Current" com Capacitor CLI e Vite. |
| Package manager | **pnpm 10** | Rápido, store único com hardlinks, lockfile rigoroso. |
| Framework | **React 19 + TypeScript + Vite** | Ecossistema maduro de gráficos/componentes; hooks integram plugins nativos; TS rigoroso ajuda nas regras de data. |
| Interface | **Tailwind CSS v4 + shadcn/ui (Radix)** | Componentes acessíveis, copiados para o projeto, customizáveis e adequados a toque em mobile. |
| Empacotador | **Capacitor** | Sucessor oficial do Cordova; webview nativa e plugins oficiais. Cordova está em manutenção; Electron/Tauri são desktop. |
| Banco | **@capacitor-community/sqlite** + SQL preparado tipado | SQLite nativo com transações, offline e privado. |
| Notificações | **@capacitor/local-notifications** | Oficial e local. Upgrade para `@capacitor-community/notifications` se precisarmos de ações na notificação. |
| Gráficos | **Recharts** + heatmap custom em CSS Grid | Declarativo, responsivo, boa integração com React. |
| Datas | **date-fns** | Funções puras e imutáveis; essencial para tratar "dia local" corretamente. |
| Validação | **zod** | Validação de configurações e dados de formulário. |
| Ícones | **lucide-react** | Leve e consistente. |
| Navegação | **React Router** + bottom tabs customizadas | Três telas com navegação simples. |
| Testes | **Vitest + Testing Library** | As regras de agendamento e métricas são funções puras; alto retorno em testes. |

### Plataformas

- **Android primeiro.** O build iOS exige macOS ou CI na nuvem e fica para depois.
- **Desktop (Electron + electron-builder).** Reaproveita 100% do código web; os lembretes rodam no processo principal com `Notification` nativa e o app fica na bandeja do sistema. O banco continua local (no desktop, `localStorage` do perfil do Electron).

---

## 4. Estrutura de pastas

```
meal-tracker/
├── docs/
│   └── PLAN.md
├── src/
│   ├── main.tsx
│   ├── App.tsx
│   ├── domain/                 # regras puras, sem plugins
│   │   ├── meal.ts
│   │   ├── settings.ts
│   │   ├── schedule.ts         # cálculo dos próximos alarmes
│   │   └── metrics.ts          # classificação dia/semana/mês/ano
│   ├── data/
│   │   ├── db.ts               # init + migrações
│   │   ├── meals.repository.ts
│   │   ├── settings.repository.ts
│   │   └── reminder-state.repository.ts
│   ├── services/
│   │   ├── notification.service.ts
│   │   └── reminder.service.ts
│   ├── features/
│   │   ├── register/           # botão de registrar + linha do tempo do dia
│   │   ├── dashboard/          # histórico, gráficos e indicadores
│   │   └── settings/           # intervalo, teto, permissões, exportar
│   ├── components/ui/          # shadcn/ui
│   ├── app/                    # router, providers, bottom tabs
│   └── lib/                    # helpers de data e formatação
├── android/                    # gerado pelo capacitor add android
├── capacitor.config.ts
└── package.json
```

A separação entre `domain/` (puro, testável no Node) e `services/` (plugins nativos) é o ponto central do design.

---

## 5. Modelo de dados (SQLite)

```sql
CREATE TABLE meals (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  consumed_at TEXT NOT NULL,             -- ISO local, ex.: 2026-12-06T07:15:00
  meal_type   TEXT NOT NULL,             -- breakfast | lunch | dinner | snack
  note        TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_meals_consumed_at ON meals(consumed_at);

CREATE TABLE settings (
  id                    INTEGER PRIMARY KEY CHECK (id = 1),
  interval_minutes      INTEGER NOT NULL DEFAULT 180,
  max_meals_per_day     INTEGER NOT NULL DEFAULT 5,
  min_meals_per_day     INTEGER NOT NULL DEFAULT 3,
  recommended_meals_day INTEGER NOT NULL DEFAULT 5,
  notifications_enabled INTEGER NOT NULL DEFAULT 1,
  updated_at            TEXT NOT NULL
);

CREATE TABLE reminder_state (
  day           TEXT PRIMARY KEY,        -- YYYY-MM-DD (dia local)
  slots_used    INTEGER NOT NULL DEFAULT 0,  -- refeições + alarmes já agendados
  last_meal_at  TEXT,
  scheduled_ids TEXT,                    -- JSON com os ids dos alarms pendentes
  updated_at    TEXT NOT NULL
);
```

`slots_used` impõe o teto diário. `scheduled_ids` permite cancelar apenas os alarmes pendentes do dia ao reagendar.

---

## 6. Algoritmo de agendamento

```
registrarRefeição(meal):
  salvar no SQLite
  estado = buscarEstadoDoDia(meal.dia)
  estado.slots_used += 1
  reagendar(estado, meal.consumedAt)

reagendar(estado, de):
  cancelarAlarmesPendentes(estado.scheduled_ids)
  se !notifications_enabled: salvar estado; retornar
  próximo = de + intervalo
  enquanto estado.slots_used < max_meals_per_day
        E diaLocal(próximo) == estado.dia:
    agendar notificação em próximo
    estado.slots_used += 1
    próximo += intervalo
  salvar estado com os novos ids

abrirApp():
  garantirPermissãoDeNotificações()
  dia = hoje()
  última = últimaRefeiçãoDoDia(dia)
  se última: reagendar(estado, última.consumedAt)
  senão: cancelarTudo()   // espera o 1º registro
  observar mudança de dia → limpar estado antigo + cancelar pendentes
```

Pontos críticos:

- Usar **hora local** (não UTC) para definir o dia.
- Cancelar apenas os IDs pertencentes ao dia atual.
- Ao reabrir o app, reidratar sempre o estado — o sistema pode ter matado os alarmes.
- Respeitar configurações alteradas: ao salvar, reagendar a partir da última refeição do dia.

---

## 7. Telas

### Registrar (principal)

- Botão grande "Registrar refeição" com tipo: café da manhã, almoço, jantar ou lanche.
- Contador do dia: `3 de 5 refeições` com status colorido.
- Linha do tempo com os horários reais dos registros.
- "Próximo lembrete: 13:15" e atalhos para editar/excluir registros.
- Estado inicial do dia: *"Registre sua primeira refeição para iniciar os lembretes."*

### Dashboard / Histórico

- Filtro de período: **Semana | Mês | Ano**.
- Classificação por dia:

| Refeições no dia | Status |
|---|---|
| `< 3` | 🔴 Insuficiente |
| `3–4` | 🟡 No mínimo |
| `5` | 🟢 Ideal |
| `> 5` | 🟠 Acima do recomendado |

- Indicadores: % de dias ideais, % de dias abaixo do mínimo, média de refeições/dia, streak e comparação com período anterior.
- Gráfico de barras por dia + heatmap estilo GitHub.
- Alerta de saúde quando vários dias seguidos ficam abaixo do mínimo: *"Seus registros mostram vários dias abaixo do mínimo. Considere procurar orientação médica."*
- Toque em um dia abre a lista de refeições daquele dia.

### Configurações

- Intervalo entre refeições em minutos (padrão 180).
- Máximo de notificações por dia (padrão 5).
- Mínimo (3) e recomendado (5) editáveis, com os padrões fixados.
- Liga/desliga das notificações e botão para abrir a permissão do Android.
- Exportar dados em CSV/JSON para levar ao médico.
- Limpar registros com confirmação.

---

## 8. Fases de execução

1. **Ambiente** — Node 24 LTS, pnpm, **JDK 21 + Android Studio/SDK** (o Capacitor 9 usa toolchain Java 21), emulador ou celular com USB debugging.
2. **Fundação** — Vite + React + TS, Tailwind + shadcn/ui, `cap init`, plataforma Android, plugins.
3. **Dados** — tabelas, migrações, repositórios tipados e testes.
4. **Domínio (TDD)** — `schedule.ts` e `metrics.ts` com testes unitários primeiro.
5. **Notificações** — agendamento, permissões (POST_NOTIFICATIONS no Android 13+), canal, reidratação na abertura e reset diário.
6. **Interface** — três abas e navegação inferior.
7. **Qualidade** — testes, build Android, instalação no emulador/dispositivo, ajustes de safe area e touch targets.
8. **Desktop** — Electron + electron-builder, notificações no processo principal, bandeja do sistema, exportação pelo diálogo nativo e ícone/splash gerados de `resources/*.svg`.
9. **Opcional (depois)** — ações na notificação ("Comi", "Adiar 15 min"), widget, exportar PDF, backend remoto para sincronização.

---

## 9. Riscos conhecidos

- **Alarmes exatos no Android:** fabricantes (Xiaomi/Samsung) e o modo Doze podem atrasar notificações. Solicitar permissão de alarmes exatos quando disponível e documentar a limitação.
- **Cancelamento de notificações:** rastrear IDs agendados por dia para não afetar outros dias.
- **Fuso horário:** todo cálculo de "dia" usa a hora local do aparelho.
- **Plugin SQLite da comunidade:** testar cedo em dispositivo real, não apenas no emulador.
- **Escopo clínico:** o app é uma ferramenta de apoio ao registro; o alerta do dashboard sugere orientação médica, não substitui diagnóstico.

---

## 10. Definition of Done

- [ ] Registrar refeição funciona e persiste no SQLite.
- [ ] Lembretes respeitam intervalo, teto diário e não cruzam a meia-noite.
- [ ] Reagendamento a partir do último registro funciona.
- [ ] Reset às 00:01 e reidratação ao abrir o app funcionam.
- [ ] Dashboard mostra semana/mês/ano com classificações e alerta de saúde.
- [ ] Configurações alteram intervalo e teto com reagendamento imediato.
- [ ] Ícone adaptativo, ícone legado e splash gerados por `pnpm assets`.
- [ ] Instalador desktop gerado pelo electron-builder e lembretes funcionando minimizado.
- [ ] APK gerado e testado no Android.
- [ ] Testes unitários das regras de agendamento e métricas passando.
