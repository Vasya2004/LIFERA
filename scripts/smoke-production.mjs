import assert from "node:assert/strict";

const baseUrl = new URL(process.env.LIFERA_URL || "https://lifera.vercel.app");
const timeoutMs = 10_000;

async function request(path, redirect = "manual") {
  const response = await fetch(new URL(path, baseUrl), {
    redirect,
    signal: AbortSignal.timeout(timeoutMs),
    headers: { "user-agent": "LIFERA production smoke" },
  });
  return response;
}

function assertRedirect(response, expectedPath) {
  assert.ok(
    [301, 302, 303, 307, 308].includes(response.status),
    `Ожидался редирект, получен HTTP ${response.status}`,
  );
  const location = response.headers.get("location");
  assert.ok(location, "У редиректа отсутствует Location");
  assert.equal(new URL(location, baseUrl).pathname, expectedPath);
}

const root = await request("/");
assertRedirect(root, "/dashboard");

const protectedPage = await request("/dashboard");
assertRedirect(protectedPage, "/login");

const login = await request("/login", "follow");
assert.equal(login.status, 200);
assert.match(await login.text(), /Войти в LIFERA/);

const register = await request("/register", "follow");
assert.equal(register.status, 200);
assert.match(await register.text(), /Создать аккаунт/);

const similarButPublic = await request("/settings-old", "follow");
assert.equal(similarButPublic.status, 404);

console.log(`Production smoke пройден: ${baseUrl.origin}`);
