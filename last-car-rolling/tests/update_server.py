"""Pretend GitHub for tests/update_lab.gd: python3 tests/update_server.py PORT"""
import hashlib, json, sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
PORT = int(sys.argv[1]); APK = bytes(range(256)) * 12000
def rel(n, digest=None, size=None, tag="lastcar-"):
    return {"tag_name": f"{tag}{n}", "draft": False, "assets": [{"name": "last-car-rolling.apk", "size": size or len(APK), "browser_download_url": f"http://127.0.0.1:{PORT}/apk", "digest": "sha256:" + (digest or hashlib.sha256(APK).hexdigest())}]}
LISTS = {"/new": [rel(900, tag="build-"), rel(7), rel(9), rel(8)], "/tampered": [rel(9, "0" * 64)], "/cut": [rel(9, size=len(APK) + 5)], "/other": [rel(900, tag="build-")], "/none": []}
class H(BaseHTTPRequestHandler):
    def do_GET(self):
        body = APK if self.path == "/apk" else json.dumps(LISTS[self.path]).encode() if self.path in LISTS else None
        self.send_response(200 if body is not None else 403); self.send_header("Content-Length", str(len(body or b""))); self.end_headers(); self.wfile.write(body or b"")
    def log_message(self, *a): pass
ThreadingHTTPServer(("127.0.0.1", PORT), H).serve_forever()
