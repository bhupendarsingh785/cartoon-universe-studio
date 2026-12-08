import functools, http.server, socketserver, sys
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8732
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
socketserver.TCPServer.allow_reuse_address = True
httpd = socketserver.TCPServer(("127.0.0.1", PORT), functools.partial(Q, directory="."))
httpd.serve_forever()
