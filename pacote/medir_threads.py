"""Mede o núcleo em C (mdsim) no próprio PC com vários números de threads (A1).

Uso (na pasta pacote, depois de calcular um CP no 3dpave, que grava a entrada do último cálculo):
    python medir_threads.py                 # usa ~/.marshall_simulator/ultima_entrada_mdsim.bin
    python medir_threads.py entrada.bin 6,12,20
Imprime uma linha por rodada: threads, tempo e se a saída é igual à da primeira rodada. Feche o que puder antes:
qualquer programa ocupando núcleos atrasa muito o mdsim (as threads esperam umas pelas outras a cada passo).
Um cálculo grande pode levar muitos minutos por rodada: para medir, use um CP de 250 g ou poucos golpes simulados.
"""
import hashlib
import json
import os
import struct
import subprocess
import sys
import tempfile
import time

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(AQUI, 'src'))
from pave3d.app import DADOS, MDSIM, NUCLEOS, _LOG, _P  # noqa: E402


def saida_sem_tempo(caminho):
    """Hash da saída sem tDem e threads do cabeçalho JSON, como o stress/cref/outeq.py."""
    with open(caminho, 'rb') as f:
        dados = f.read()
    n = struct.unpack('<I', dados[:4])[0]
    cab = json.loads(dados[4:4 + n])
    cab.pop('tDem', None)
    cab.pop('threads', None)
    return hashlib.sha256(json.dumps(cab, sort_keys=True).encode() + dados[4 + n:]).hexdigest()


def rodar(entrada, threads):
    env = dict(os.environ)
    with tempfile.TemporaryDirectory(prefix='mdsim-') as d:
        out = os.path.join(d, 'out.bin')
        t0 = time.time()
        p = subprocess.run([MDSIM, entrada, out, str(threads)], env=env, stdout=subprocess.DEVNULL,
                           stderr=subprocess.PIPE)
        dt = time.time() - t0
        if p.returncode != 0:
            return dt, 'erro ' + p.stderr.decode('utf-8', 'replace')[-200:]
        return dt, saida_sem_tempo(out)


def main():
    entrada = sys.argv[1] if len(sys.argv) > 1 else os.path.join(DADOS, 'ultima_entrada_mdsim.bin')
    if not os.path.exists(entrada):
        sys.exit(f'sem entrada: {entrada} (calcule um CP no 3dpave antes)')
    if len(sys.argv) > 2:
        lista = [int(x) for x in sys.argv[2].split(',')]
    else:
        lista = sorted({x for x in (_P, NUCLEOS, round(_LOG * 0.6), _LOG // 2, _LOG) if x})
    print(f'processadores lógicos {_LOG}; núcleos P {_P or "não híbrida"}; padrão do app {NUCLEOS}; entrada {entrada}')
    ref = None
    for t in lista:
        dt, h = rodar(entrada, t)
        if ref is None and not h.startswith('erro'):
            ref = h
        igual = h if h.startswith('erro') else ('igual' if h == ref else 'DIFERENTE')
        print(f'threads {t:3d}  {dt:8.1f} s  {igual}', flush=True)


if __name__ == '__main__':
    main()
