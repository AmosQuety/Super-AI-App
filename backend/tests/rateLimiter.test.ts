import "./support/testEnvironment";
import assert from "node:assert/strict";
import http from "node:http";
import { AddressInfo } from "node:net";
import express from "express";
import { RateLimitService } from "../src/auth/rate-limiting";
import { SecurityConfig } from "../src/auth/security";

const RENDER_CHAIN = (client: string) => `${client}, 172.70.250.154, 10.30.225.224`;

function status(port: number, client: string, token?: string): Promise<number> {
  return new Promise((resolve, reject) => {
    http
      .get(
        {
          port,
          host: "127.0.0.1",
          path: "/graphql",
          headers: {
            "X-Forwarded-For": RENDER_CHAIN(client),
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        },
        (res) => {
          res.resume();
          res.on("end", () => resolve(res.statusCode ?? 0));
        },
      )
      .on("error", reject);
  });
}

async function theGraphQLLimiterCapsEachClientSeparately() {
  const app = express();
  app.set("trust proxy", 3);
  app.use("/graphql", RateLimitService.getGraphQLLimiter());
  app.get("/graphql", (_req, res) => void res.send("ok"));
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const { port } = server.address() as AddressInfo;

  try {
    for (let i = 0; i < 100; i++) {
      assert.equal(await status(port, "41.210.145.140"), 200, `request ${i + 1} of 100 is allowed`);
    }
    assert.equal(await status(port, "41.210.145.140"), 429, "the 101st request in a minute is refused");
    assert.equal(
      await status(port, "34.145.120.165"),
      200,
      "another client has its own allowance",
    );
  } finally {
    server.close();
  }
}

const tokenFor = (id: string, options: { password?: string; sessionVersion?: number } = {}) =>
  SecurityConfig.generateToken({
    id,
    email: `${id}@example.test`,
    role: "USER",
    password: options.password ?? "hash",
    sessionVersion: options.sessionVersion ?? 0,
  });

async function withTheLimiter<T>(run: (port: number) => Promise<T>): Promise<T> {
  const app = express();
  app.set("trust proxy", 3);
  app.use("/graphql", RateLimitService.getGraphQLLimiter());
  app.get("/graphql", (_req, res) => void res.send("ok"));
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  try {
    return await run((server.address() as AddressInfo).port);
  } finally {
    server.close();
  }
}

// Many phones can sit behind one public address, so a signed-in user is counted by account, with a
// larger allowance, and only callers without a valid session share their address's allowance.
async function signedInUsersAreCountedByAccountNotByAddress() {
  await withTheLimiter(async (port) => {
    const shared = "41.210.145.140";
    const alice = tokenFor("user_alice");
    const bob = tokenFor("user_bob");

    for (let i = 0; i < 300; i++) {
      assert.equal(await status(port, shared, alice), 200, `request ${i + 1} of 300 for a signed-in user`);
    }
    assert.equal(await status(port, shared, alice), 429, "the 301st request in a minute is refused");
    assert.equal(await status(port, shared, bob), 200, "another user on the same address is not affected");
    assert.equal(await status(port, shared), 200, "nor is an anonymous caller on that address");
    assert.equal(await status(port, "34.145.120.165", alice), 429, "the account's allowance follows it to another address");
  });
}

// A token the server no longer accepts (the owner signed out other sessions or changed the
// password) still verifies as a signature. It must not share the owner's current allowance, or a
// thief holding it could keep the owner locked out with 429 answers for the token's whole life.
async function aRevokedTokenCannotSpendTheOwnersCurrentAllowance() {
  await withTheLimiter(async (port) => {
    const stolen = tokenFor("user_carol", { sessionVersion: 0 });
    const current = tokenFor("user_carol", { sessionVersion: 1 });
    const afterPasswordChange = tokenFor("user_carol", { sessionVersion: 1, password: "new-hash" });

    for (let i = 0; i < 300; i++) await status(port, "203.0.113.20", stolen);
    assert.equal(await status(port, "203.0.113.20", stolen), 429, "the thief runs out of their own allowance");
    assert.equal(await status(port, "198.51.100.20", current), 200, "the owner's current session is untouched");
    assert.equal(await status(port, "198.51.100.20", afterPasswordChange), 200, "and so is a session after a password change");
  });
}

async function aTokenThatIsNotValidIsTreatedAsAnonymous() {
  await withTheLimiter(async (port) => {
    const forged = `${tokenFor("user_mallory").slice(0, -4)}AAAA`;
    for (let i = 0; i < 100; i++) assert.equal(await status(port, "198.51.100.9", forged), 200);
    assert.equal(await status(port, "198.51.100.9", forged), 429, "a forged token gets no larger allowance");
    assert.equal(await status(port, "198.51.100.10", forged), 200, "and is counted with its own address");
  });
}

theGraphQLLimiterCapsEachClientSeparately()
  .then(signedInUsersAreCountedByAccountNotByAddress)
  .then(aRevokedTokenCannotSpendTheOwnersCurrentAllowance)
  .then(aTokenThatIsNotValidIsTreatedAsAnonymous)
  .then(() => {
    console.log("rateLimiter tests passed");
    process.exit(0);
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
