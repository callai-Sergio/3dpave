"""Janela do 3dpave.

Abre a interface (web/3dpave_app.html) numa janela própria com o pywebview (WebView2 no Windows).
Um servidor local serve a página e o núcleo em C (bin/mdsim): no Marshall e no giratório, a física da compactação
roda compilada, com todos os núcleos; formas, mastique e bolhas continuam na página. Sem o mdsim para este
sistema, a física roda em JavaScript na página.
Sem o pywebview, ou com --browser, abre a mesma interface no navegador padrão.
"""
import atexit
import base64
import hashlib
import http.server
import json
import os
import secrets
import struct
import subprocess
import sys
import tempfile
import threading
import webbrowser
from urllib.parse import parse_qs, urlparse

AQUI = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.join(AQUI, 'web')
MDSIM = os.path.join(AQUI, 'bin', 'mdsim.exe' if os.name == 'nt' else 'mdsim')
HTML = '3dpave_app.html'
TITULO = '3dpave'
DADOS = os.environ.get('MARSHALL_SIM_DIR') or os.path.join(os.path.expanduser('~'), '.marshall_simulator')
CURVAS = os.path.join(DADOS, 'minhas_curvas.json')
# Threads do mdsim: variável MD_THREADS manda; sem ela, ~60 % dos processadores lógicos. Em CPUs híbridas (ex.: i7-1370P, 20 lógicos
# com 8 núcleos de eficiência) usar todos faz o cálculo esperar os núcleos lentos; PA 8 levou >66 min no PC (171 s no vid1 com 16).
_LOG = os.cpu_count() or 1


def nucleos_desempenho():
    """Núcleos físicos de desempenho (P) numa CPU híbrida do Windows; None se não for híbrida ou sem a informação.
    GetLogicalProcessorInformationEx(RelationProcessorCore): um registro por núcleo físico, com EfficiencyClass no
    byte 9 (maior = mais rápido). Com uma thread por núcleo P, nenhuma espera pelos núcleos de eficiência (A1)."""
    if os.name != 'nt':
        return None
    try:
        import ctypes
        k32 = ctypes.windll.kernel32
        n = ctypes.c_ulong(0)
        k32.GetLogicalProcessorInformationEx(0, None, ctypes.byref(n))
        buf = ctypes.create_string_buffer(n.value)
        if not k32.GetLogicalProcessorInformationEx(0, buf, ctypes.byref(n)):
            return None
        classes, off = [], 0
        while off + 10 <= n.value:
            tam = int.from_bytes(buf.raw[off + 4:off + 8], 'little')
            if tam <= 0:
                break
            classes.append(buf.raw[off + 9])
            off += tam
        if not classes or min(classes) == max(classes):
            return None
        return classes.count(max(classes))
    except Exception:
        return None


_P = nucleos_desempenho()
try:
    NUCLEOS = max(1, int(os.environ.get('MD_THREADS', '')))
except ValueError:
    NUCLEOS = _P if _P else max(1, round(_LOG * 0.6))


class Api:
    """Funções chamadas pela página (window.pywebview.api.*)."""

    def __init__(self):
        self._janela = None

    def load_curves(self):
        if not os.path.exists(CURVAS):
            return '[]'
        with open(CURVAS, encoding='utf-8') as f:
            return f.read()

    def save_curves(self, texto):
        json.loads(texto)  # valida antes de gravar
        os.makedirs(DADOS, exist_ok=True)
        with open(CURVAS, 'w', encoding='utf-8') as f:
            f.write(texto)
        return CURVAS

    def save_file(self, nome, b64):
        import webview
        tipo = getattr(getattr(webview, 'FileDialog', None), 'SAVE', None) or webview.SAVE_DIALOG
        caminho = self._janela.create_file_dialog(tipo, directory=os.path.expanduser('~'), save_filename=nome)
        if not caminho:
            return ''
        if isinstance(caminho, (list, tuple)):
            caminho = caminho[0]
        with open(caminho, 'wb') as f:
            f.write(base64.b64decode(b64))
        return caminho


class Guardados:
    """Resultados (O1) e misturas soltas (O6) já calculados, numa pasta do usuário. O nome do arquivo é o hash da entrada do
    mdsim e do próprio mdsim: outra entrada ou outra versão do núcleo nunca acham o arquivo antigo. O mdsim dá a mesma saída,
    byte a byte, com qualquer número de threads, então um resultado guardado é igual ao que sairia de novo.
    Acima do limite (MARSHALL_CACHE_GB, padrão 2; 0 desliga), saem os que estão há mais tempo sem uso."""

    def __init__(self, pasta=None, limite_gb=None):
        self.pasta = pasta or os.path.join(DADOS, 'guardados')
        if limite_gb is None:
            try:
                limite_gb = float(os.environ.get('MARSHALL_CACHE_GB', '2').replace(',', '.'))
            except ValueError:
                limite_gb = 2
        self.limite = int(limite_gb * 1e9)
        self._mdsim = None
        if self.limite > 0:
            try:
                os.makedirs(self.pasta, exist_ok=True)
            except OSError:
                self.limite = 0

    def _hash(self, dados):
        if self._mdsim is None:
            with open(MDSIM, 'rb') as f:
                self._mdsim = hashlib.sha256(f.read()).digest()
        return hashlib.sha256(self._mdsim + dados).hexdigest()

    def resultado(self, entrada):
        """Caminho do resultado desta entrada; None com a guarda desligada."""
        return os.path.join(self.pasta, f'resultado_{self._hash(entrada)}.bin') if self.limite > 0 else None

    def mistura(self, entrada):
        """Caminho da mistura solta desta entrada: o hash sem os campos da compactação (26_nativo.js, nativeInput). O mdsim
        confere a mistura de novo ao abrir; um campo esquecido aqui custaria tempo, não um resultado errado."""
        if self.limite <= 0 or len(entrada) < 11 * 4 + 29 * 8:
            return None
        ints, dbl = list(struct.unpack_from('<11i', entrada, 0)), list(struct.unpack_from('<29d', entrada, 44))
        if ints[3] not in (1, 2):  # só Marshall e giratório têm a queda no molde
            return None
        for i in (3, 4, 6, 7, 8, 9, 10):  # protocolo, modo do AVC, golpes, golpes simulados, giros, giros simulados, segregação
            ints[i] = 0
        for i in (1, 6, 13, 14, 15, 16, 17, 18):  # altura alvo, massa do soquete, escE, P, escP, ângulo, Tg, segK
            dbl[i] = 0.0
        return os.path.join(self.pasta, f'mistura_{self._hash(struct.pack("<11i29d", *ints, *dbl) + entrada[44 + 29 * 8:])}.bin')

    @staticmethod
    def ler(caminho):
        try:
            with open(caminho, 'rb') as f:
                dados = f.read()
            soma, corpo = dados[:32], dados[32:]
            if hashlib.sha256(corpo).digest() != soma:  # arquivo danificado: calcula de novo
                os.remove(caminho)
                return None
            os.utime(caminho)
            return corpo
        except OSError:
            return None

    def gravar(self, caminho, corpo):
        try:
            with open(caminho + '.tmp', 'wb') as f:
                f.write(hashlib.sha256(corpo).digest())
                f.write(corpo)
            os.replace(caminho + '.tmp', caminho)
        except OSError:  # disco cheio ou sem permissão: o cálculo vale do mesmo jeito
            pass

    def limpar(self):
        """Apaga os menos usados até caber no limite, só entre os arquivos que esta classe cria."""
        arqs = []
        try:
            for e in os.scandir(self.pasta):
                if e.name.startswith(('resultado_', 'mistura_')) and e.name.endswith(('.bin', '.tmp')):
                    i = e.stat()
                    arqs.append((i.st_mtime, i.st_size, e.path))
            total = sum(a[1] for a in arqs)
            for _, tam, caminho in sorted(arqs):
                if total <= self.limite:
                    break
                os.remove(caminho)
                total -= tam
        except OSError:
            pass


class Nativo:
    """Roda o mdsim e guarda a última linha de progresso que ele escreve. Uma simulação nova (o usuário clicou de
    novo em "Gerar corpo de prova") encerra a anterior, que a página já descartou. rodar() devolve a saída e de onde ela veio:
    'resultado' (guardado), 'mistura' (começou da mistura solta guardada) ou '' (tudo calculado)."""

    def __init__(self):
        self.token = secrets.token_urlsafe(16)
        self.ok = os.path.exists(MDSIM)
        self.trava = threading.Lock()
        self.progresso = {}
        self.proc = None
        self.guardados = Guardados()

    def cancelar(self):
        p = self.proc
        if p is not None and p.poll() is None:
            p.kill()

    def rodar(self, entrada):
        self.cancelar()
        g = self.guardados
        pronto = g.resultado(entrada)
        saida = g.ler(pronto) if pronto else None
        if saida is not None:
            return saida, 'resultado'
        solta = g.mistura(entrada)
        with self.trava, tempfile.TemporaryDirectory(prefix='mdsim-') as d:
            fin, fout = os.path.join(d, 'in.bin'), os.path.join(d, 'out.bin')
            with open(fin, 'wb') as f:
                f.write(entrada)
            try:  # cópia da última entrada, para medir threads e flags no próprio PC (pacote/medir_threads.py)
                os.makedirs(DADOS, exist_ok=True)
                with open(os.path.join(DADOS, 'ultima_entrada_mdsim.bin'), 'wb') as f:
                    f.write(entrada)
            except OSError:
                pass
            self.progresso = {}
            origem = ''
            flags = getattr(subprocess, 'CREATE_NO_WINDOW', 0)
            p = self.proc = subprocess.Popen([MDSIM, fin, fout, str(NUCLEOS)] + ([solta] if solta else []), stdout=subprocess.DEVNULL,
                                             stderr=subprocess.PIPE, creationflags=flags)
            erro = []
            # o mdsim escreve "P<tab>etapa<tab>fração<tab>texto" a cada passo; o resto é mensagem de erro
            for linha in iter(p.stderr.readline, b''):
                partes = linha.decode('utf-8', 'replace').rstrip('\r\n').split('\t')
                if len(partes) == 4 and partes[0] == 'P':
                    self.progresso = {'stage': partes[1], 'pct': float(partes[2]), 'text': partes[3]}
                    if partes[3].startswith('Mistura solta guardada'):  # o mdsim aceitou o arquivo
                        origem = 'mistura'
                else:
                    erro.append('\t'.join(partes))
            if p.wait() != 0:
                raise RuntimeError(f'mdsim terminou com código {p.returncode}: {" ".join(erro)[-500:]}')
            with open(fout, 'rb') as f:
                saida = f.read()
        if origem:
            try:
                os.utime(solta)  # usada agora: a última a sair na limpeza
            except OSError:
                pass
        if pronto:
            g.gravar(pronto, saida)
            g.limpar()
        return saida, origem


def servidor(nativo, porta=0):
    """Servidor local: a pasta web e, em native/, o núcleo em C. O token impede que outra página use o mdsim."""

    class Handler(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *a, **k):
            super().__init__(*a, directory=WEB, **k)

        def log_message(self, *a):
            pass

        def _json(self, obj, code=200):
            corpo = json.dumps(obj).encode('utf-8')
            self.send_response(code)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Content-Length', str(len(corpo)))
            self.end_headers()
            self.wfile.write(corpo)

        def _token_ok(self):
            return parse_qs(urlparse(self.path).query).get('t', [''])[0] == nativo.token

        def do_GET(self):
            rota = urlparse(self.path).path
            if rota == '/native/info':
                return self._json({'ok': nativo.ok, 'token': nativo.token, 'threads': NUCLEOS})
            if rota == '/native/progress':
                return self._json(nativo.progresso if self._token_ok() else {}, 200 if self._token_ok() else 403)
            return super().do_GET()

        def do_POST(self):
            if urlparse(self.path).path != '/native/mdsim' or not self._token_ok() or not nativo.ok:
                return self._json({'erro': 'não autorizado'}, 403)
            entrada = self.rfile.read(int(self.headers.get('Content-Length', 0)))
            try:
                saida, origem = nativo.rodar(entrada)
            except Exception as e:  # o worker cai para o JavaScript
                return self._json({'erro': str(e)}, 500)
            self.send_response(200)
            self.send_header('Content-Type', 'application/octet-stream')
            self.send_header('Content-Length', str(len(saida)))
            self.send_header('X-3dpave-Guardado', origem)
            self.end_headers()
            self.wfile.write(saida)

    srv = http.server.ThreadingHTTPServer(('127.0.0.1', porta), Handler)
    srv.daemon_threads = True
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, f'http://127.0.0.1:{srv.server_address[1]}/{HTML}'


def aviso(texto):
    """No .exe sem console (PyInstaller --windowed) não há saída padrão: um print() derrubaria o app."""
    if sys.stdout is not None:
        print(texto, flush=True)


def main():
    if not os.path.exists(os.path.join(WEB, HTML)):
        sys.exit(f'Não encontrei {HTML} em {WEB}. Reinstale o pacote.')
    nativo = Nativo()
    atexit.register(nativo.cancelar)  # ao fechar a janela, o cálculo em andamento para junto
    srv, url = servidor(nativo)
    motor = f'núcleo em C com {NUCLEOS} núcleos' if nativo.ok else 'JavaScript (sem o mdsim para este sistema)'
    aviso(f'{TITULO}: física do Marshall e do giratório em {motor}.')
    try:
        import webview
    except ImportError:
        webview = None
        aviso('pywebview não está instalado (pip install pywebview); usando o navegador.')
    if webview is None or '--browser' in sys.argv[1:]:
        aviso(f'{TITULO}: abrindo {url} no navegador. Feche com Ctrl+C.')
        threading.Timer(0.5, webbrowser.open, (url,)).start()
        try:
            threading.Event().wait()
        except KeyboardInterrupt:
            pass
        nativo.cancelar()
        srv.shutdown()
        return
    api = Api()
    api._janela = webview.create_window(TITULO, url, js_api=api, width=1440, height=920, min_size=(900, 640))
    webview.start()
    nativo.cancelar()
    srv.shutdown()


if __name__ == '__main__':
    main()
