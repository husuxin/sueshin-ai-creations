"""Serve the bundled game from loopback. Python 3, no third-party packages."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import sys
import webbrowser

class GameServer(ThreadingHTTPServer):
    request_queue_size = 64
    daemon_threads = True

def main():
    folder = Path(__file__).resolve().parent / 'dist'
    if not (folder / 'index.html').is_file():
        raise SystemExit('请先完整解压游戏包，或在源码目录运行 npm ci 和 npm run build。')
    handler = partial(SimpleHTTPRequestHandler, directory=str(folder))
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8846
    try:
        server = GameServer(('127.0.0.1', port), handler)
    except OSError as error:
        raise SystemExit(f'本地端口 {port} 无法使用。请先关闭之前启动的游戏窗口，再双击启动。\n{error}')
    with server:
        address = f'http://127.0.0.1:{server.server_port}/'
        print(f'雾湾守灯人 · {address}\n在此窗口按 Ctrl+C 可退出。', flush=True)
        if '--no-browser' not in sys.argv:
            webbrowser.open(address)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass

if __name__ == '__main__':
    main()
