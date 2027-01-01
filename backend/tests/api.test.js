// API tests: real HTTP requests to a running server with a real MongoDB.
const { test } = require("node:test");
const assert = require("node:assert/strict");

const BASE = process.env.TEST_URL || "http://localhost:3000";
const username = `test${Date.now()}`;
const password = "secret123";

const post = (path, body) =>
  fetch(BASE + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

test("signup creates a user once", async () => {
  assert.equal((await post("/signup", { username, password })).status, 200);
  assert.equal((await post("/signup", { username, password })).status, 409);
});

test("signup rejects a short password", async () => {
  const res = await post("/signup", { username: `${username}x`, password: "1" });
  assert.equal(res.status, 400);
});

test("login rejects a wrong password", async () => {
  const res = await post("/login", { username, password: "wrong-password" });
  assert.equal(res.status, 401);
});

test("a logged-in user can read posts, others cannot", async () => {
  const { token } = await (await post("/login", { username, password })).json();
  assert.equal((await fetch(`${BASE}/posts`)).status, 401);
  const res = await fetch(`${BASE}/posts`, { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(res.status, 200);
});