"""Yerel geliştirme sunucusu: public/ klasörünü yalnızca bu bilgisayara (127.0.0.1) sunar ve tarayıcının
eski dosyaları önbellekten kullanmaması için her yanıta "Cache-Control: no-cache" ekler.

Kullanım:  python3 tools/sunucu.py [port]     (varsayılan 8765)
"""
import functools
import http.server
import pathlib
import sys

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
KOK = pathlib.Path(__file__).resolve().parent.parent / 'public'


class Isleyici(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
                      '.webmanifest': 'application/manifest+json', '.js': 'text/javascript'}

    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()


if __name__ == '__main__':
    sunucu = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Isleyici, directory=str(KOK)))
    print(f'BEP Asistanı: http://localhost:{PORT}  (durdurmak için Ctrl+C)')
    sunucu.serve_forever()
