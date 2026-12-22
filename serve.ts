// serve.ts — a tiny static server for play-testing: node serve.ts, then
// open http://localhost:8080. Standard library only.

import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(fileURLToPath(new URL(".", import.meta.url)), "game");
const types: Record<string, string> = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".png": "image/png",
  ".jpg": "image/jpeg",
};

createServer((req, res) => {
  const path = normalize(join(root, decodeURIComponent((req.url || "/").split("?")[0])));
  try {
    const body = readFileSync(path === root ? join(root, "index.html") : path);
    res.writeHead(200, { "content-type": types[extname(path)] || "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end("not found");
  }
}).listen(8080, () => console.log("Marmalade Reef Grand Prix at http://localhost:8080"));
