# 3dpave 1.1.0 alfa

Corpo de prova asfáltico virtual: agregados reais, compactação [W], Marshall ou giratória, mastique, vazios e bolhas, com exportação em STL.

© 2026 Sergio Callai. Versão alfa, em teste.

## Como abrir

- **Windows:** dê dois cliques em `3dpave.exe`. Se o Windows avisar que o programa não é assinado, clique em "Mais informações" e "Executar assim mesmo".
- **Outros sistemas, com Python 3.9+:** `pip install 3dpave-1.1.0a2-py3-none-any.whl` e depois `3dpave`.

Funciona sem internet. A Ajuda e as Referências estão na própria tela.

## Exemplos e resultados salvos

- **Exemplos:** no alto do formulário há o menu "Exemplos prontos" (Marshall e giratório, curvas do DNIT, da TL Asphalt-StB 07/13 e da AASHTO). Eles já vêm calculados: ao abrir, o app só refaz os voxels, o mastique e as bolhas (de 20 s a 1 min), em vez de 5 a 17 min de compactação.
- **Salvar:** depois de qualquer cálculo, "Salvar resultado (.mdres.gz)" (em Exportar) grava a mistura calculada em um arquivo de 4 a 20 MB.
- **Abrir:** "Abrir resultado…" (ao lado de "Restaurar padrão") abre um arquivo salvo, o seu ou de um colega. Mande o arquivo `.mdres.gz` junto com as suas observações.
- **Repetir é rápido:** o app guarda cada cálculo. O mesmo caso volta sem rodar a física de novo, e mudar só a compactação (golpes, giros, modo ou AVC alvo) começa da mistura já solta no molde. A ficha Compactação mostra "resultado guardado" ou "mistura solta guardada".
- O giratório de tamanho real ainda não está calibrado: o AVC dele não é um valor de laboratório (o exemplo SMA, por exemplo, dá AVC alto demais).

## O que testar

1. Abra com uma curva da lista e gere o CP rápido (protocolo [W], 250 g, 2–4 min).
2. Rode um Marshall com a sua mistura e compare o AVC previsto com o do laboratório (10–40 min).
3. Gire o 3D, use os cortes e exporte os STL.

Anote o que der errado (mensagem, curva, protocolo, tempo) e mande para o Sergio.

## Limites desta versão

- A calibração do Marshall (λ 0,56, escala de energia 0,0015) foi feita com Albayati (2024), betumes 60/70 e 40/50, com as formas medidas: erro médio de 0,2 a 0,4 pp no AVC (média de 6 CPs). Um CP isolado varia ~1 pp com a semente.
- O giratório, outros ligantes e as formas de calcário e granito ainda não foram calibrados.
- Simulações em tamanho real são lentas no app (até mais de 1 h no giratório).
