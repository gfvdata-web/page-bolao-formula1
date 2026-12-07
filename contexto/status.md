# Status das etapas

> Fonte única do status de cada etapa (era a seção 8 do antigo `CONTEXTO.md`).
> Ao começar uma etapa: ⬜ → 🟡. Ao concluí-la: 🟡 → ✅. Mudança de status vai
> no mesmo commit do trabalho correspondente.

Status: ⬜ não iniciada · 🟡 em andamento · ✅ concluída

Cada etapa é pensada para ser desenvolvida em **uma conversa focada**: ler o
arquivo da etapa indicada (e o que o mapa do `CLAUDE.md` apontar para o tema) e
trabalhar **apenas** nela, respeitando as entradas/saídas descritas no arquivo,
para não invadir as etapas vizinhas.

| Etapa | Status | Arquivo | Resumo |
|-------|--------|---------|--------|
| 1 | ✅ | `etapas/etapa-1-parser-pontuacao.md` | Parser do WhatsApp + pontuação; formatos de resultado, `drivers.json`, `players.json` |
| 2 | ✅ | `etapas/etapa-2-jolpica.md` | Jolpica-F1: calendário, entry list, resultado; `race_id`, `resolve_race`, `fases`/`equipes` |
| 3 | ✅ | `etapas/etapa-3-dados-do-site.md` | `site.py`: `scores/`, `standings.json`, `bets.json`, `results.json`; compensação |
| 4 | ✅ | `etapas/etapa-4-site.md` | Site estático (todas as abas/sub-abas da temporada) e seus ajustes posteriores |
| 5 | ✅ | `etapas/etapa-5-github-actions.md` | `pipeline.py` + workflow; códigos de saída 0/1/2; verificador; bugs de Madrid |
| 6 | ✅ | `etapas/etapa-6-forms-apps-script.md` | Forms + Apps Script → `repository_dispatch`; PAT |
| 7 | 🟡 | `etapas/etapa-7-historico.md` | Temporadas 2021–2025, regras por ano, modo histórico `?ano`, página `?jogador` |
| 8 | ✅ | `etapas/etapa-8-navegacao-analises.md` | Menu, `?jogadores`, `?pilotos`, perfis, base de equipes |
| 9 | 🟡 | `etapas/etapa-9-app-android.md` | App Android nativo (Kotlin/Compose), APK pelo Worker (até a 0.2.0, Releases), envio de palpite pelo app |

## Em aberto

- **Etapa 7:** falta exibir a sinalização por rodada (`rounds_sem_palpite`,
  `total_recalculado`, `total_somado` no `standings.json`). Ver "Pendência" na
  sub-etapa 2026-09-08d.
- **Etapa 8:** concluída em 2026-10-03 (v1 revisada e aprovada pelo usuário,
  links das tabelas da temporada para os perfis incluídos).
- **Etapa 9:** 9a–9f implementadas em 2026-10-08 (CI verde; `app-v0.1.0` e
  `app-v0.1.1` publicadas). Falta o usuário: validar no celular (instalar a
  0.1.0 e atualizar por cima para a 0.1.1), fazer backup do keystore,
  publicar o `doPost` (SETUP.md passo 8) e testar um envio ponta a ponta, e
  decidir sobre a verificação de desenvolvedor do Android (ver "Ponto em
  aberto" na etapa-9). Etapa fica 🟡 até essa validação.
  9g (2026-10-21, abas Rendimento/Hall of Fame, temporadas antigas, pipeline
  na aba Enviar) publicada como `app-v0.2.0` (build 19, run verde); falta
  validar no celular.
  9h (2026-10-30): APK no KV e `versao.json` no D1 pelo Worker `bolao-f1-app`
  (`bolaof1.gfvdata.com/app/`), itens b/c do `plano-futuro-cloudflare.md`.
  Publicada como `app-v0.3.0`; falta instalar a 0.3.0 à mão nos celulares
  (a 0.2.0 só procura no Releases).
- **Rodada 20/2026 (Interlagos) com dois pilotos da rodada** (2026-11-07):
  leitor, pontuação e site prontos. Depois do quali, conferir se o Câmara saiu
  como `CAM` no `results/20.json` (senão ajustar o alias e rodar `retry 20`).
- **Vigia (item d):** código recuperado para `vigia/` em 2026-11-07 e
  `pendentes.json` passou a ser gerado. Falta conferir nos logs do Worker se o
  disparo funcionou numa rodada real e então desligar a vigília do `pipeline.yml`.
- **Temporada 2026 encerrada** (2026-12-06): pódio no Hall of Fame (Dalla,
  Ferrari, Vinícius) e Gazeta publicada em `docs/gazeta/2026.html`; Gazetas de
  2021–2025 publicadas em 2026-12-07 (etapa-4 mesma data). Para 2027:
  subir `TEMPORADA_ATUAL` e gerar os dados da nova temporada (etapa-4 mesma data).
- Pendências gerais e decisões adiadas: seção 9 de `visao-geral.md`.
