import { createReadStream, existsSync } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";

const root = process.argv[2];
const port = Number(process.argv[3] ?? 5174);

if (!root) {
  throw new Error("Missing static root path");
}

const contentTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
};

const server = createServer(async (request, response) => {
  const urlPath = decodeURIComponent(request.url?.split("?")[0] ?? "/");
  const relativePath = urlPath === "/" ? "index.html" : urlPath.slice(1);
  const filePath = normalize(join(root, relativePath));
  const fallbackPath = join(root, "index.html");
  const targetPath = existsSync(filePath) ? filePath : fallbackPath;

  try {
    const fileStat = await stat(targetPath);
    if (!fileStat.isFile()) {
      response.writeHead(404);
      response.end("Not found");
      return;
    }

    response.writeHead(200, {
      "Content-Type": contentTypes[extname(targetPath)] ?? "application/octet-stream",
    });
    createReadStream(targetPath).pipe(response);
  } catch {
    response.writeHead(500);
    response.end("Server error");
  }
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Frontend static server listening on http://127.0.0.1:${port}`);
});
