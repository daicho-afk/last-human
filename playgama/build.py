"""Playgama 用アーカイブを作る: python3 playgama/build.py
出力: dist/playgama/ と dist/last-human-playgama.zip
- Bridge SDK (CDN) を読み込み、bridge-glue.js を埋め込む
- ゲーム本体の <script> は type="text/plain" にして、Bridge の準備後に glue が実行する
"""
import os, re, shutil, sys, zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'dist', 'playgama')
BRIDGE = '<script src="https://bridge.playgama.com/v2/stable/playgama-bridge.js"></script>'

def main():
    html = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
    glue = open(os.path.join(ROOT, 'playgama', 'bridge-glue.js'), encoding='utf-8').read()
    i = html.rfind('<script>')
    if i < 0 or html.count('<script>') != 1:
        sys.exit('index.html: expected exactly one inline <script>')
    html = html[:i] + '<script type="text/plain" id="lh-game">' + html[i + len('<script>'):]
    j = html.rfind('</body>')
    html = html[:j] + '<script>\n' + glue + '\n</script>\n' + html[j:]
    html = html.replace('</head>', BRIDGE + '\n</head>', 1)
    if os.path.isdir(OUT):
        shutil.rmtree(OUT)
    os.makedirs(OUT)
    open(os.path.join(OUT, 'index.html'), 'w', encoding='utf-8').write(html)
    shutil.copy(os.path.join(ROOT, 'three.min.js'), OUT)
    shutil.copy(os.path.join(ROOT, 'playgama', 'playgama-bridge-config.json'), OUT)
    z = os.path.join(ROOT, 'dist', 'last-human-playgama.zip')
    with zipfile.ZipFile(z, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as f:
        for n in sorted(os.listdir(OUT)):
            f.write(os.path.join(OUT, n), n)
    print(z, os.path.getsize(z))

if __name__ == '__main__':
    main()
