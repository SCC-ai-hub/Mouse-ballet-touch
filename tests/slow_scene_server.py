"""Local verification server: hold a curtain request or fail it without editing art.

Create tmp/hold-curtain or tmp/fail-curtain before testing on port 8791.
Only request handling is delayed; this is not browser automation.
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import time

ROOT=Path(__file__).resolve().parents[1]
class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
    def do_GET(self):
        if self.path.split('?')[0].endswith('/curtain-closed.png'):
            if (ROOT/'tmp/fail-curtain').exists():
                self.send_error(503);return
            while (ROOT/'tmp/hold-curtain').exists():time.sleep(.1)
        super().do_GET()
    def end_headers(self):
        self.send_header('Cache-Control','no-store')
        super().end_headers()
if __name__=='__main__':
    ThreadingHTTPServer(('127.0.0.1',8791),partial(Handler,directory=str(ROOT/'app'))).serve_forever()
