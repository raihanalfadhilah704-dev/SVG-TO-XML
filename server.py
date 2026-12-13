# Jalankan: python3 server.py   (buka http://localhost:8080)
import http.server, socket, os, functools
PORT = int(os.environ.get('PORT', 8080))
ROOT = os.path.dirname(os.path.abspath(__file__))

class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
                      '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json'}
    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

try:
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM); s.connect(('10.255.255.255', 1)); ip = s.getsockname()[0]; s.close()
except Exception:
    ip = None
print('Server jalan:\n  http://localhost:%d' % PORT)
if ip: print('  http://%s:%d  (dari perangkat lain di WiFi yang sama)' % (ip, PORT))
http.server.ThreadingHTTPServer(('0.0.0.0', PORT), functools.partial(H, directory=ROOT)).serve_forever()
