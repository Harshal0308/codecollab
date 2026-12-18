const http = require("http");
const net = require("net");
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");

const PROXY_HOST = process.env.PROXY_HOST || "127.0.0.1";
const PROXY_PORT = parseInt(process.env.PROXY_PORT || "8080", 10);
const FRONTEND_PORT = parseInt(process.env.FRONTEND_PORT || "3001", 10);
const BACKEND_PORT = parseInt(process.env.BACKEND_PORT || "4001", 10);

const useDev = process.argv.includes("--dev");
const nextBin = path.join(__dirname, "frontend", "node_modules", "next", "dist", "bin", "next");
const hasBuild = fs.existsSync(path.join(__dirname, "frontend", ".next", "BUILD_ID"));
const frontendMode = useDev || !hasBuild ? "dev" : "start";

function isBackendPath(url = "") {
  return (
    url === "/api" ||
    url.startsWith("/api/") ||
    url === "/health" ||
    url.startsWith("/socket.io")
  );
}

function getTargetPort(url) {
  return isBackendPath(url) ? BACKEND_PORT : FRONTEND_PORT;
}

const backendProc = spawn(process.execPath, [path.join(__dirname, "backend", "server.js")], {
  cwd: path.join(__dirname, "backend"),
  env: { ...process.env, PORT: String(BACKEND_PORT) },
  stdio: "inherit",
});

const frontendProc = spawn(
  process.execPath,
  [nextBin, frontendMode, "-p", String(FRONTEND_PORT), "-H", "127.0.0.1"],
  {
    cwd: path.join(__dirname, "frontend"),
    env: { ...process.env, BACKEND_URL: `http://127.0.0.1:${BACKEND_PORT}` },
    stdio: "inherit",
  }
);

const proxyServer = http.createServer((req, res) => {
  const targetPort = getTargetPort(req.url);
  const proxyReq = http.request(
    {
      hostname: "127.0.0.1",
      port: targetPort,
      path: req.url,
      method: req.method,
      headers: {
        ...req.headers,
        "x-forwarded-host": req.headers["x-forwarded-host"] || req.headers.host || "",
        "x-forwarded-proto": req.headers["x-forwarded-proto"] || "http",
      },
    },
    (proxyRes) => {
      res.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
      proxyRes.pipe(res);
    }
  );

  proxyReq.on("error", (err) => {
    if (!res.headersSent) {
      res.writeHead(502, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: `Upstream unavailable (${err.code || err.message})` }));
    } else {
      res.destroy();
    }
  });

  req.pipe(proxyReq);
});

proxyServer.on("upgrade", (req, clientSocket, head) => {
  const targetPort = getTargetPort(req.url);
  const upstream = net.connect(targetPort, "127.0.0.1", () => {
    const lines = [`${req.method} ${req.url} HTTP/${req.httpVersion}`];
    for (let i = 0; i < req.rawHeaders.length; i += 2) {
      lines.push(`${req.rawHeaders[i]}: ${req.rawHeaders[i + 1]}`);
    }
    lines.push("", "");
    upstream.write(lines.join("\r\n"));
    if (head && head.length > 0) {
      upstream.write(head);
    }
    clientSocket.pipe(upstream);
    upstream.pipe(clientSocket);
  });

  const closeBoth = () => {
    if (!clientSocket.destroyed) clientSocket.destroy();
    if (!upstream.destroyed) upstream.destroy();
  };

  upstream.on("error", closeBoth);
  clientSocket.on("error", closeBoth);
});

proxyServer.listen(PROXY_PORT, PROXY_HOST, () => {
  console.log(
    `CodeCollab proxy listening on http://${PROXY_HOST}:${PROXY_PORT} (frontend=${frontendMode}:${FRONTEND_PORT}, backend:${BACKEND_PORT})`
  );
});

function shutdown() {
  proxyServer.close();
  backendProc.kill();
  frontendProc.kill();
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
