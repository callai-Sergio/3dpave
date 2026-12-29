#!/usr/bin/env bash
# Prova curta do núcleo C para o GitHub (e para rodar à mão): grava a entrada de um caso pequeno e confere que a saída é a
# mesma, byte a byte, com 1 e 4 threads e com as compilações x86-64-v2 (a do pacote) e x86-64-v3 (AVX2).
#   bash stress/cref/ci.sh [w] [marshall] [giratorio]      (sem nomes: os três)      sai 1 se algo divergir ou falhar
# A prova completa (5 casos, 1/4/16 threads) continua sendo a do README desta pasta, no vid1.
set -euo pipefail
RAIZ=$(cd "$(dirname "$0")/../.." && pwd); CREF=$(mktemp -d); export CREF; trap 'rm -rf "$CREF"' EXIT
[ $# -gt 0 ] || set -- w marshall giratorio
for m in v2 v3; do gcc -O3 -march=x86-64-$m -ffp-contract=off -fopenmp -o "$CREF/mdsim_$m" "$RAIZ/native/mdsim.c" -lm; done
declare -A SPEC=(
  [w]='{"mass":120,"size":"p","proto":"w","avcMode":"travado","lib":"RT"}'
  [marshall]='{"mass":120,"size":"p","proto":"marshall","avcMode":"livre","lib":"RT","marshall":{"golpes":50,"sim":1}}'
  [giratorio]='{"mass":120,"size":"p","proto":"giratorio","avcMode":"livre","lib":"RT","gir":{"N":100,"sim":3}}'
)
# só a entrada interessa: o "mdsim" da gravação copia o arquivo e sai com erro, para o harness não refazer voxels e bolhas
mkdir -p "$CREF/casos"; printf '#!/bin/sh\ncp "$1" "$CREF/casos/$CASO.bin"\nexit 3\n' > "$CREF/grava"; chmod +x "$CREF/grava"
R=$CREF/resultado.txt; : > "$R"
for c in "$@"; do
  CASO=$c MD_NATIVE="$CREF/grava" node "$RAIZ/stress/bench_native.mjs" 4 "${SPEC[$c]}" > /dev/null
  [ -s "$CREF/casos/$c.bin" ] || { echo "FALHA: entrada do caso $c não gravada"; exit 1; }
  for par in "mdsim_v2 4" "mdsim_v2 1" "mdsim_v3 4"; do bash "$RAIZ/stress/cref/cmp.sh" $par "$c" | tee -a "$R"; done
done
# por caso: 1 referência (v2, 4 threads) e 2 comparações; qualquer outra contagem é falha
if [ "$(grep -c 'REF$' "$R")" != $# ] || [ "$(grep -c 'IGUAL$' "$R")" != $((2 * $#)) ]; then echo 'FALHA: saída diferente ou rodada incompleta'; exit 1; fi
echo "OK: $((2 * $#)) comparações iguais"
