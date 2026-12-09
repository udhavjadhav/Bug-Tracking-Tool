import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parsePagination, slugify, uniqueSlug } from "../http";
import {
  hashToken,
  randomToken,
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
} from "../token";

describe("token utils", () => {
  const user = { id: "user-1", email: "a@test.dev", name: "A" };

  it("signs and verifies access tokens", () => {
    const token = signAccessToken(user);
    const payload = verifyAccessToken(token);
    assert.equal(payload.id, "user-1");
    assert.equal(payload.email, "a@test.dev");
  });

  it("signs and verifies refresh tokens", () => {
    const token = signRefreshToken(user);
    const payload = verifyRefreshToken(token);
    assert.equal(payload.id, "user-1");
  });

  it("refresh tokens are unique per issuance (jti)", () => {
    const a = signRefreshToken(user);
    const b = signRefreshToken(user);
    assert.notEqual(a, b);
  });

  it("access tokens do not verify as refresh tokens", () => {
    const token = signAccessToken(user);
    assert.throws(() => verifyRefreshToken(token));
  });

  it("hashToken is deterministic and hex", () => {
    assert.equal(hashToken("abc"), hashToken("abc"));
    assert.notEqual(hashToken("abc"), hashToken("abd"));
    assert.match(hashToken("abc"), /^[0-9a-f]{64}$/);
  });

  it("randomToken returns unique 64-char hex strings", () => {
    const a = randomToken();
    const b = randomToken();
    assert.match(a, /^[0-9a-f]{64}$/);
    assert.notEqual(a, b);
  });
});

describe("slugify / uniqueSlug", () => {
  it("slugifies names", () => {
    assert.equal(slugify("My Workspace!"), "my-workspace");
    assert.equal(slugify("  Hello   World  "), "hello-world");
    assert.equal(slugify("!!!"), "workspace");
  });

  it("uniqueSlug suffixes collisions", async () => {
    const taken = new Set(["my-workspace", "my-workspace-2"]);
    const slug = await uniqueSlug("My Workspace", async (s) => taken.has(s));
    assert.equal(slug, "my-workspace-3");
  });
});

describe("parsePagination", () => {
  it("defaults to page 1 / limit 20", () => {
    assert.deepEqual(parsePagination({}), { page: 1, limit: 20, skip: 0 });
  });

  it("parses and clamps values", () => {
    assert.deepEqual(parsePagination({ page: "3", limit: "10" }), { page: 3, limit: 10, skip: 20 });
    assert.deepEqual(parsePagination({ page: "0", limit: "999" }), { page: 1, limit: 100, skip: 0 });
    assert.deepEqual(parsePagination({ page: "x", limit: "y" }), { page: 1, limit: 20, skip: 0 });
  });
});
