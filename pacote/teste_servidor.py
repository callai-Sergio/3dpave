"""Teste: sobe só o servidor do mini app (página + mdsim) numa porta fixa, sem janela."""
import os
import sys
import threading

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(AQUI, 'src'))
from pave3d.app import HTML, WEB, Nativo, servidor  # noqa: E402

# a pasta web/ só existe depois do build_pacote.py; se o HTML da raiz é mais novo, a página servida seria uma versão velha
copia, raiz = os.path.join(WEB, HTML), os.path.join(os.path.dirname(AQUI), HTML)
if not os.path.exists(copia):
    sys.exit(f'{copia} não existe: rode antes "python build_pacote.py" na pasta pacote/.')
if os.path.exists(raiz) and os.path.getmtime(raiz) > os.path.getmtime(copia):
    print(f'AVISO: {raiz} é mais novo que a cópia servida; rode "python build_pacote.py" para atualizar.', flush=True)

nativo = Nativo()
srv, url = servidor(nativo, int(sys.argv[1]) if len(sys.argv) > 1 else 8772)
print(url, 'mdsim:', nativo.ok, flush=True)
threading.Event().wait()
