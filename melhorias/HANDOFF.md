# Handoff (atualizado em 2027-01-01)

Uma página só: o que vale hoje e o que está em aberto. Ao fechar um bloco, **reescrever** as linhas que mudaram, sem empilhar notas; o detalhe vai para `BACKLOG.md` e `docs/historic/`. Notas antigas: `docs/historic/HANDOFF_ate_2026-12-28.md`.

## O que vale hoje
- **AVC oficial:** sem as reentrâncias da superfície (`st.AVC`). O geométrico (`st.AVCgeo`) é secundário; alvo acima de 10 % é geométrico (EN 12697-6:2020). Números de AVC anteriores a 2026-12-26 podem estar na outra régua (A17).
- **Calibração:** λ 0,56 e escE 0,0015, com a opção (c) do atrito (A16). Albayati, Marshall 75 golpes, 6 sementes: erro médio 0,39 pp no 60/70 e 0,18 pp no 40/50.
- **Formas:** o padrão é RT (medidas, F001 + F004), a única forma em que a calibração vale. Com calcário (WL), o AVC sai ~4,3 pp alto no 60/70.
- **Exemplos:** os 6 usam RT e a calibração nova, semente 2024.
- **Núcleo C:** threads acima dos núcleos livres travam o mdsim. A S2t (PR 7) está provada: 30 de 30 comparações iguais no vid1 (5 casos, 1/4/16 threads, native e x86-64-v2, 2026-12-29). O ganho de tempo com 16 threads ficou dentro do ruído (+4 % e −8 % em duas rodadas do m1200).
- **Verificação automática:** `.github/workflows/verificar.yml` roda em todo PR: HTML em dia com `src/`, golden (JS e C) e saída igual com 1 e 4 threads (`stress/cref/ci.sh`).
- **Cálculos guardados (O1, O6; 2027-01-01):** o servidor do pacote guarda o resultado e a mistura solta em `~/.marshall_simulator/guardados` (`Guardados` em `app.py`, 4º argumento do `mdsim`). Saída igual byte a byte; prova em `stress/cref/ci.sh guardados`, que roda no GitHub. Mudou a física da queda ou o `Sim`? Subir `SOLTA_VER`.
- **Pacote:** `pacote/src/pave3d/web/` e `bin/` são gerados pelo `build_pacote.py` e não ficam no Git. Sem gcc o build para (`--sem-mdsim` gera só com JavaScript). O `3dpave_app.html` da raiz continua versionado.
- **Licença:** todos os direitos reservados (`LICENSE`, escolha do Sergio em 2026-12-29).

## Em aberto
1. **Golden do Windows:** a referência win32 é a antiga. No PC: `node stress/golden.mjs --record`.
2. **Física:** Pb 4,0 % ainda densa demais (−0,78 pp) e inclinação 31 % abaixo da do laboratório no 60/70.
3. **Sem conferir com a calibração nova:** misturas [W] (usam WL/WG), granito (WG) e giratório contra dados publicados (A13).
4. **Medir no PC:** `pacote/medir_threads.py`, para decidir a fase de velocidade.
5. **Fase 4 (velocidade), resto:** S2k/S2l/S6c (e S6a/S6b) mudam o resultado, então só com calibração reduzida no vid1. Passos do DEM hoje nos exemplos: no Marshall, reunir + queda são ~30 % (75 de 265 mil) e os golpes 70 %; no giratório, reunir + queda são 65 % (125 de 192 mil).
6. **Fase 5 (app e versão nova):** abrir com um exemplo, botão Cancelar, 3 sementes, aviso fora da faixa calibrada, `.exe` novo.
7. **Sem teste no Windows:** núcleos P no `app.py` (S2v), `medir_threads.py` e o build do pacote sem os gerados no Git.

## Onde estão as coisas
- vid1: `~/workspace/3dpave_fase2` e `~/workspace/3dpave_fase2_rt`; os `.jsonl` da fase 2 só existem lá (`stress/results/fase2_*.jsonl`).
- Provas do núcleo C: `stress/cref/README.md`. Grades da calibração: `stress/grids/fase2_*.json`.
