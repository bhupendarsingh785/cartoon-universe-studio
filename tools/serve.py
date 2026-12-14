"""serve — static file server (render pages ke liye).

  python3 tools/serve.py [port]     default 8732
"""
import functools, http.server, socketserver, sys


def main(port=8732):
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(("127.0.0.1", port), functools.partial(Q, directory="."))
    print(f"serving on http://127.0.0.1:{port}")
    httpd.serve_forever()


if __name__ == "__main__":
    if "-h" in sys.argv or "--help" in sys.argv:
        print(__doc__)
        sys.exit(0)
    main(int(sys.argv[1]) if len(sys.argv) > 1 else 8732)
