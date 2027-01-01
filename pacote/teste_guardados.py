"""Teste do que o app guarda (O1 e O6), pelo servidor local, como a página usa.

    python pacote/teste_guardados.py <mdsim> <entrada A> <entrada B>

A e B são entradas do mdsim com a mesma mistura e compactações diferentes (stress/cref/ci.sh grava as duas). Confere que repetir A
devolve o resultado guardado, que B começa da mistura guardada e dá a mesma saída de um cálculo inteiro, que um arquivo
danificado é recalculado, e que a limpeza respeita o limite. Usa uma pasta temporária: não toca na do usuário."""
import json
import os
import struct
import sys
import tempfile
import time
import urllib.request

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(AQUI, 'src'))


def fisica(saida):
    """A saída sem o tempo e o número de threads, que mudam de uma rodada para outra."""
    tam = struct.unpack_from('<I', saida)[0]
    cab = json.loads(saida[4:4 + tam])
    cab.pop('tDem')
    cab.pop('threads')
    return cab, saida[4 + tam:]


def main():
    mdsim, arq_a, arq_b = sys.argv[1:4]
    with tempfile.TemporaryDirectory() as pasta:
        os.environ.update(MARSHALL_SIM_DIR=pasta, MARSHALL_CACHE_GB='1')
        from pave3d import app
        app.MDSIM = os.path.abspath(mdsim)
        nativo = app.Nativo()
        srv, url = app.servidor(nativo)
        base = url.rsplit('/', 1)[0]
        abrir = urllib.request.build_opener(urllib.request.ProxyHandler({})).open

        def rodar(entrada):
            t = time.time()
            with abrir(urllib.request.Request(f'{base}/native/mdsim?t={nativo.token}', data=entrada)) as r:
                return r.read(), r.headers['X-3dpave-Guardado'], time.time() - t

        def conferir(nome, certo):
            print('ok   ' if certo else 'FALHA', nome)
            if not certo:
                sys.exit(1)

        with open(arq_a, 'rb') as f:
            a = f.read()
        with open(arq_b, 'rb') as f:
            b = f.read()
        nativo.guardados.limite = 0
        ref_b, origem, t_b = rodar(b)
        conferir(f'B inteiro, com a guarda desligada ({t_b:.1f} s)', origem == '' and not os.listdir(nativo.guardados.pasta))
        nativo.guardados.limite = 10 ** 9
        a1, origem, t1 = rodar(a)
        conferir(f'A calculado ({t1:.1f} s)', origem == '')
        a2, origem, t2 = rodar(a)
        conferir(f'A repetido vem guardado, igual ({t2:.2f} s)', origem == 'resultado' and a2 == a1)
        b1, origem, t3 = rodar(b)
        conferir(f'B começa da mistura guardada, igual ao inteiro ({t3:.1f} s)', origem == 'mistura' and fisica(b1) == fisica(ref_b))
        pronto = nativo.guardados.resultado(a)
        with open(pronto, 'r+b') as f:
            f.seek(5000)
            f.write(b'\x00\xff\x00\xff')
        a3, origem, _ = rodar(a)
        conferir('resultado danificado é recalculado, igual', origem == 'mistura' and fisica(a3) == fisica(a1))
        conferir('outra versão do mdsim não usa o que foi guardado', app.Guardados(limite_gb=1).resultado(a) == pronto
                 and _outra_versao(app, pasta, mdsim).resultado(a) != pronto)
        os.utime(nativo.guardados.resultado(b), (1, 1))
        total = sum(e.stat().st_size for e in os.scandir(nativo.guardados.pasta))
        nativo.guardados.limite = total - 1
        nativo.guardados.limpar()
        conferir('a limpeza tira só o menos usado', not os.path.exists(nativo.guardados.resultado(b)) and os.path.exists(pronto))
        srv.shutdown()


def _outra_versao(app, pasta, mdsim):
    outro = os.path.join(pasta, 'mdsim_outro')
    with open(mdsim, 'rb') as f, open(outro, 'wb') as g:
        g.write(f.read() + b'\x00')
    antes, app.MDSIM = app.MDSIM, outro
    try:
        g = app.Guardados(limite_gb=1)
        g.resultado(b'')  # fixa o hash do mdsim
        return g
    finally:
        app.MDSIM = antes


if __name__ == '__main__':
    main()
