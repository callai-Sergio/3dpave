# 3dpave

Corpo de prova Marshall virtual pelo método de Wan et al. (2024), *Algorithms to create realistic virtual asphalt mixtures*, Computers and Structures 298, 107391, com compactação Marshall e giratória por DEM. Interface em português ou inglês.

© 2026 Sergio Callai. Versão alfa, para teste.

## Instalação

**Windows, sem Python:** abra `3dpave.exe`. Na primeira vez o Windows pode avisar que o programa não é assinado: clique em "Mais informações" e "Executar assim mesmo".

**Com Python 3.9 ou mais novo (Windows, Linux, macOS):**

```
pip install 3dpave-1.1.0a2-py3-none-any.whl
```

## Uso

```
3dpave
```

ou `python -m pave3d`. O programa abre numa janela própria. No Windows, essa janela usa o WebView2, que já vem no Windows 10 e 11.

- Funciona sem internet: o three.js (a biblioteca 3D) vem junto. Sem internet, as fontes da interface viram as do sistema.
- As curvas criadas em "Adicionar curva" ficam em `~/.marshall_simulator/minhas_curvas.json`. A pasta muda com a variável `MARSHALL_SIM_DIR`.
- Opção `--browser`: abre no navegador padrão em vez da janela.
- A física do Marshall e do giratório roda no núcleo em C (`bin/mdsim`), com vários núcleos; formas, mastique e bolhas, na janela. Sem o mdsim, tudo roda em JavaScript, bem mais devagar.
- **Cálculos guardados:** o app guarda em `~/.marshall_simulator/guardados` o resultado de cada cálculo e a mistura solta, logo depois da queda no molde. Repetir um caso não roda a física de novo; mudar só a compactação (golpes, giros, energia, pressão, modo ou AVC alvo) começa da mistura guardada. O resultado é o mesmo, byte a byte. A pasta fica em até 2 GB, e saem os menos usados; `MARSHALL_CACHE_GB` muda o limite, e 0 desliga. Pode ser apagada a qualquer momento.

## Avisos

- Os padrões de Avançado (película λ 0,56 e escala de energia 0,0015) foram calibrados com os dados de Albayati (2024), Marshall com 75 golpes e as formas medidas (F001 + F004): erro médio no AVC de 0,39 pp no betume 60/70 e 0,18 pp no 40/50 (média de 6 CPs). Com formas de calcário o AVC sai alto. Outras granulometrias e o giratório ainda não foram calibrados.
- Um CP isolado pode variar ~1 pp de AVC com a semente; compare médias de vários CPs.
- As peneiras intermediárias das faixas AC/PA da TL Asphalt-StB 07/13 são aproximadas (status R): confira-as na norma. Os valores K também ainda precisam ser conferidos.

## Exemplos e resultados salvos

O menu "Exemplos prontos" abre misturas já calculadas (pasta `exemplos/` da raiz, Git LFS); "Salvar resultado" e "Abrir resultado…" gravam e abrem arquivos `.mdres.gz`. Os exemplos entram na wheel e no `.exe`.

## Montar o pacote

No Windows, `python pacote/gerar_exe.py` faz tudo (git pull, git lfs pull, wheel, `.exe` e o zip); `construir_no_pc.bat` chama o mesmo script.

Na raiz do repositório, `node build.mjs`; depois, nesta pasta, `python build_pacote.py --exe`. O three.js r128 (MIT, `vendor/`) é copiado para dentro do pacote.
