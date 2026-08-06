/* ============================================================
   Serves the working tree under a /Live-Lavish/ prefix, the way
   GitHub Pages does for a project site.

   The live site is NOT at a domain root. Every href, src and url()
   in this project is relative so that works, but a single
   root-absolute path ("/css/styles.css") would load fine in local
   development and 404 in production. tests/subpath.spec.js runs
   against this server to catch exactly that.

   Mounts the repo rather than copying it, so it always tests the
   current working tree.
   ============================================================ */
const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const PREFIX = "/Live-Lavish";
const PORT = Number(process.env.SUBPATH_PORT) || 4199;

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".ico": "image/x-icon"
};

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
  let pathname = decodeURIComponent(url.pathname);

  if (pathname === PREFIX) {
    res.writeHead(302, { Location: PREFIX + "/" });
    return res.end();
  }

  if (!pathname.startsWith(PREFIX + "/")) {
    res.writeHead(404, { "Content-Type": "text/plain" });
    return res.end("Outside the project prefix — this is what a root-absolute path would hit.");
  }

  let rel = pathname.slice(PREFIX.length + 1) || "index.html";
  if (rel.endsWith("/")) rel += "index.html";

  const file = path.resolve(ROOT, rel);

  // Never serve outside the repo.
  if (!file.startsWith(ROOT)) {
    res.writeHead(403, { "Content-Type": "text/plain" });
    return res.end("Forbidden");
  }

  fs.readFile(file, (err, data) => {
    if (err) {
      res.writeHead(404, { "Content-Type": "text/plain" });
      return res.end("Not found: " + rel);
    }
    res.writeHead(200, {
      "Content-Type": TYPES[path.extname(file).toLowerCase()] || "application/octet-stream",
      "Cache-Control": "no-store"
    });
    res.end(data);
  });
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Subpath server: http://127.0.0.1:${PORT}${PREFIX}/`);
});
