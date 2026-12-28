# Печатает резюме с собранного сайта в PDF: python resume.py <папка сайта> <куда сложить> [chrome]
import sys, threading, functools, pathlib
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright

site, out = sys.argv[1], pathlib.Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

srv = ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=site))
threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{srv.server_port}/resume/"

def run(setup=None):
    with sync_playwright() as p:
        b = p.chromium.launch(channel=sys.argv[3] if len(sys.argv) > 3 else None)
        for name, hash_, w in (("volodin-mobile", "", 390), ("volodin-a4", "#a4", 794)):
            g = b.new_page(viewport={"width": w, "height": 900})
            if setup: setup(g)
            g.emulate_media(media="print")
            if not g.goto(url + hash_, wait_until="load").ok: sys.exit("нет страницы резюме")
            g.evaluate("document.fonts.ready")
            print(name, "кадров:", g.evaluate("[...document.images].filter(i=>i.naturalWidth>200).length"), "из", g.evaluate("document.querySelectorAll('.c').length+1"))
            g.evaluate("t => document.title += t", " · A4" if hash_ else " · Мобильная версия")
            f = str(out / (name + ".pdf"))
            if hash_:
                g.add_style_tag(content="@page{size:A4;margin:11mm 0 9mm}@page:first{margin-top:0}")
                g.pdf(path=f, print_background=True, prefer_css_page_size=True)
            else:
                h = g.evaluate("Math.ceil(document.body.getBoundingClientRect().height)") + 2
                g.pdf(path=f, print_background=True, width="390px", height=f"{h}px")
        b.close()

if __name__ == "__main__":
    run()
