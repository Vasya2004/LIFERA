import http from "node:http";
import https from "node:https";

const listenHost = process.env.LIFERA_PROXY_HOST || "127.0.0.1";
const listenPort = Number(process.env.LIFERA_PROXY_PORT || 54329);
const target = new URL(process.env.LIFERA_SUPABASE_TARGET || "https://bhawpttoahwnjeznwsyi.supabase.co");

const server = http.createServer((request, response) => {
  const headers = { ...request.headers, host: target.host };
  delete headers["content-length"];

  const upstream = https.request(
    {
      protocol: target.protocol,
      hostname: target.hostname,
      port: target.port || 443,
      method: request.method,
      path: request.url,
      headers,
    },
    (upstreamResponse) => {
      response.writeHead(upstreamResponse.statusCode || 502, upstreamResponse.headers);
      upstreamResponse.pipe(response);
    },
  );

  upstream.on("error", (error) => {
    console.error(`[proxy] ${request.method} ${request.url}: ${error.message}`);
    if (!response.headersSent) response.writeHead(502, { "content-type": "application/json" });
    response.end(JSON.stringify({ message: "Supabase proxy unavailable" }));
  });

  request.pipe(upstream);
});

server.listen(listenPort, listenHost, () => {
  console.log(`[proxy] http://${listenHost}:${listenPort} -> ${target.origin}`);
});
