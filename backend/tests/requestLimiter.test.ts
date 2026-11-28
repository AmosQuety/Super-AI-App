import assert from "node:assert/strict";
import { createWindowLimiter } from "../src/auth/requestLimiter";

function allowsTheLimitThenRefusesWithAWaitTime() {
  const limiter = createWindowLimiter({ limit: 3, windowMs: 60_000 });
  const t0 = 1_000_000;
  for (let i = 0; i < 3; i++) assert.equal(limiter.allow("a", t0 + i).allowed, true);
  const refused = limiter.allow("a", t0 + 10);
  assert.equal(refused.allowed, false);
  assert.equal(refused.allowed === false && refused.retryAfterMs, 60_000 - 10);
}

function theWindowOpensAgainAndKeysAreIndependent() {
  const limiter = createWindowLimiter({ limit: 1, windowMs: 1_000 });
  assert.ok(limiter.allow("a", 0).allowed);
  assert.ok(!limiter.allow("a", 999).allowed, "still inside the window");
  assert.ok(limiter.allow("b", 999).allowed, "another key is not affected");
  assert.ok(limiter.allow("a", 1_000).allowed, "a full window later");
}

function theTableOfKeysStaysBoundedWhateverTheCallersSend() {
  const limiter = createWindowLimiter({ limit: 1, windowMs: 60_000, maxKeys: 100 });
  for (let i = 0; i < 5_000; i++) limiter.allow(`stranger-${i}`, 1_000 + i);
  assert.ok(limiter.trackedKeys() <= 100);
  assert.ok(limiter.allow("fresh", 10_000).allowed, "a new key is still served when the table is full");
}

function nonsenseSettingsAreRefusedAtStartup() {
  assert.throws(() => createWindowLimiter({ limit: 0, windowMs: 1_000 }), /limit/);
  assert.throws(() => createWindowLimiter({ limit: 1, windowMs: 0 }), /window/);
}

allowsTheLimitThenRefusesWithAWaitTime();
theWindowOpensAgainAndKeysAreIndependent();
theTableOfKeysStaysBoundedWhateverTheCallersSend();
nonsenseSettingsAreRefusedAtStartup();
console.log("requestLimiter tests passed");
