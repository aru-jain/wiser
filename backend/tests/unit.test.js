// Unit tests: single functions, no server or database.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const { readCursor, readLimit, sliceCursorPage } = require("../dist/utils/cursor");
const { requireAuth } = require("../dist/middleware/auth.middleware");

test("readCursor accepts a valid id and rejects a bad one", () => {
  assert.equal(readCursor(undefined), undefined);
  assert.equal(readCursor("a".repeat(24)), "a".repeat(24));
  assert.equal(readCursor("abc"), null);
});

test("readLimit uses a default and stays between 1 and 50", () => {
  assert.equal(readLimit(undefined), 10);
  assert.equal(readLimit("500"), 50);
  assert.equal(readLimit("0"), 1);
});

test("sliceCursorPage reports whether there is another page", () => {
  const page = sliceCursorPage([{ _id: 1 }, { _id: 2 }, { _id: 3 }], 2);
  assert.equal(page.data.length, 2);
  assert.equal(page.hasMore, true);
  assert.equal(page.nextCursor, "2");
});

function runAuth(header) {
  process.env.JWT_SECRET = "unit-secret";
  const req = { headers: { authorization: header } };
  const out = { status: null, passed: false, req };
  const res = { status(code) { out.status = code; return this; }, json() {} };
  requireAuth(req, res, () => { out.passed = true; });
  return out;
}

test("requireAuth rejects a missing token", () => {
  assert.equal(runAuth(undefined).status, 401);
});

test("requireAuth accepts a valid token", () => {
  const token = jwt.sign({ userId: "u1" }, "unit-secret");
  const out = runAuth(`Bearer ${token}`);
  assert.equal(out.passed, true);
  assert.equal(out.req.userId, "u1");
});