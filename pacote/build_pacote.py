"""Monta o pacote do 3dpave a partir do app atual.

1. Copia ../3dpave_app.html para src/pave3d/web/, trocando o three.js da CDN pela cópia
   local (vendor/three.min.js, r128, MIT), para o app abrir sem internet.
2. Compila o núcleo em C (../native/mdsim.c) para src/pave3d/bin/ com o gcc (no Windows, o WinLibs),
   com -march=x86-64-v2 -ffp-contract=off para rodar em qualquer PC x86-64 recente com a mesma saída. Sem gcc o build
   para (o mdsim não fica mais no Git); com --sem-mdsim o pacote sai sem ele e a física roda em JavaScript, bem mais lenta.
   As pastas src/pave3d/web/ e src/pave3d/bin/ são só saída deste script (ignoradas pelo Git).
3. Gera o wheel e o sdist (python -m build).
4. Com --exe, gera dist/3dpave.exe com o PyInstaller (Windows, sem precisar de Python).
5. Zip para os colegas: LEIA-ME, protocolo de teste, wheel e o .exe (se gerado).

Rode na pasta pacote/:  python build_pacote.py [--exe] [--sem-mdsim]
Antes, rode `node build.mjs` na raiz para o HTML estar atualizado.
"""
import glob
import hashlib
import os
import re
import shutil
import subprocess
import sys
import zipfile

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
WEB = os.path.join(AQUI, 'src', 'pave3d', 'web')
CDN = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js'
THREE_SHA256 = '9274bbcec8d96168626c732b5d31c775aa8cfb7eaa0599bec0c175908a2c1ce2'


def versao():
    with open(os.path.join(AQUI, 'src', 'pave3d', '__init__.py'), encoding='utf-8') as f:
        return re.search(r"__version__ = '([^']+)'", f.read()).group(1)


def copiar_web():
    three = os.path.join(AQUI, 'vendor', 'three.min.js')
    with open(three, 'rb') as f:
        # o Git do Windows pode trocar LF por CRLF (core.autocrlf): o hash vale para o arquivo com LF
        if hashlib.sha256(f.read().replace(b'\r\n', b'\n')).hexdigest() != THREE_SHA256:
            sys.exit('vendor/three.min.js não é o r128 esperado')
    with open(os.path.join(RAIZ, '3dpave_app.html'), encoding='utf-8') as f:
        html = f.read()
    if CDN not in html:
        sys.exit('o HTML não carrega o three.js r128 da CDN: atualize CDN em build_pacote.py')
    html = html.replace(CDN, 'three.min.js')
    os.makedirs(WEB, exist_ok=True)
    with open(os.path.join(WEB, '3dpave_app.html'), 'w', encoding='utf-8', newline='\n') as f:
        f.write(html)
    shutil.copy(three, os.path.join(WEB, 'three.min.js'))
    shutil.copy(os.path.join(AQUI, 'vendor', 'LICENSE-three.txt'), os.path.join(WEB, 'LICENSE-three.txt'))
    # exemplos prontos (stress/gerar_exemplos.mjs grava em ../exemplos): o app só mostra o menu se a pasta existir
    ex = os.path.join(RAIZ, 'exemplos')
    destino = os.path.join(WEB, 'exemplos')
    shutil.rmtree(destino, ignore_errors=True)
    if os.path.isfile(os.path.join(ex, 'index.json')):
        os.makedirs(destino)
        for nome in os.listdir(ex):
            if nome.endswith('.mdres.gz') and os.path.getsize(os.path.join(ex, nome)) < 1024:
                sys.exit(f'{nome} é só um ponteiro do Git LFS: rode "git lfs install" e "git lfs pull" e tente de novo')
            if nome == 'index.json' or nome.endswith('.mdres.gz'):
                shutil.copy(os.path.join(ex, nome), os.path.join(destino, nome))
        print('exemplos:', len([n for n in os.listdir(destino) if n.endswith('.mdres.gz')]))
    else:
        print('sem exemplos (pasta exemplos/ não encontrada): o menu fica oculto')


def gcc():
    achado = shutil.which('gcc')
    if achado:
        return achado
    winlibs = glob.glob(os.path.join(os.path.expanduser('~'), 'AppData', 'Local', 'Microsoft', 'WinGet', 'Packages',
                                     'BrechtSanders.WinLibs*', 'mingw64', 'bin', 'gcc.exe'))
    return winlibs[0] if winlibs else None


def compilar_mdsim():
    bindir = os.path.join(AQUI, 'src', 'pave3d', 'bin')
    os.makedirs(bindir, exist_ok=True)
    nome = 'mdsim.exe' if os.name == 'nt' else 'mdsim'
    for velho in ('mdsim.exe', 'mdsim'):
        if os.path.exists(os.path.join(bindir, velho)):
            os.remove(os.path.join(bindir, velho))
    cc = gcc()
    if not cc:
        if '--sem-mdsim' in sys.argv[1:]:
            print('gcc não encontrado: o pacote sai sem o mdsim (física em JavaScript, bem mais lenta)')
            return
        sys.exit('gcc não encontrado: instale o WinLibs (winget install BrechtSanders.WinLibs.POSIX.UCRT) e rode de novo,\n'
                 'ou passe --sem-mdsim para gerar o pacote só com a física em JavaScript (bem mais lenta).')
    env = dict(os.environ, PATH=os.path.dirname(cc) + os.pathsep + os.environ.get('PATH', ''))
    estatico = ['-static'] if os.name == 'nt' else []
    # -ffp-contract=off: sem fundir a*b+c (FMA), para qualquer máquina e qualquer -march darem a mesma saída
    subprocess.run([cc, '-O3', '-march=x86-64-v2', '-ffp-contract=off', '-fopenmp', *estatico,
                    '-o', os.path.join(bindir, nome),
                    os.path.join(RAIZ, 'native', 'mdsim.c'), '-lm'], env=env, check=True)


def wheel():
    subprocess.run([sys.executable, '-m', 'build', '--outdir', 'dist'], cwd=AQUI, check=True)


def zipar(v):
    """Zip para os colegas: LEIA-ME, protocolo de teste, wheel e, se foi gerado, o .exe."""
    whl = f'3dpave-{v}-py3-none-any.whl'
    exe_ = os.path.join(AQUI, 'dist', '3dpave.exe')
    with zipfile.ZipFile(os.path.join(AQUI, f'3dpave_{v}.zip'), 'w', zipfile.ZIP_DEFLATED) as z:
        z.write(os.path.join(AQUI, 'LEIA-ME.md'), 'LEIA-ME.md')
        z.write(os.path.join(AQUI, 'TEST_PROTOCOL.md'), 'TEST_PROTOCOL.md')
        z.write(os.path.join(AQUI, 'dist', whl), whl)
        if os.path.exists(exe_):
            z.write(exe_, '3dpave.exe')


def exe():
    web = os.path.join('src', 'pave3d', 'web')
    subprocess.run([sys.executable, '-m', 'PyInstaller', '--noconfirm', '--onefile', '--windowed',
                    '--name', '3dpave', '--distpath', 'dist', '--workpath', 'build',
                    '--add-data', f'{web}{os.pathsep}pave3d/web',
                    '--add-data', f'{os.path.join("src", "pave3d", "bin")}{os.pathsep}pave3d/bin',
                    '--paths', 'src', '--collect-all', 'webview', 'exe_main.py'], cwd=AQUI, check=True)


if __name__ == '__main__':
    v = versao()
    copiar_web()
    compilar_mdsim()
    wheel()
    if '--exe' in sys.argv[1:]:
        exe()
    zipar(v)
    print(f'pronto: versão {v} em {os.path.join(AQUI, "dist")}')
