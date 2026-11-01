import "./support/testEnvironment";
import assert from "node:assert/strict";
import { FaceRecognitionService } from "../src/services/faceRecognitionService";
import { faceAuthMutations } from "../src/resolvers/mutations/faceAuthMutations";
import {
  ANONYMOUS_FACE_TOOL_LIMIT,
  SIGNED_IN_FACE_TOOL_LIMIT,
  resetFaceToolLimits,
} from "../src/auth/faceToolLimit";

let engineCalls = 0;
FaceRecognitionService.prototype.checkHealth = async () => ({ isOnline: true }) as any;
FaceRecognitionService.prototype.compareFaces = async () => (engineCalls++, { success: true, data: { similarity: 1 } }) as any;
FaceRecognitionService.prototype.findFaceInCrowd = async () => (engineCalls++, { success: true, matches: 1, processed_image: "x" }) as any;
FaceRecognitionService.prototype.verifyFace = async () => (engineCalls++, { success: false }) as any;

function makeContext(options: { userId?: string; ip?: string } = {}) {
  const created: string[] = [];
  const taskService = {
    createTask: async () => (created.push("task"), { id: "t1" }),
    markProcessing: async () => undefined,
    updateProgress: async () => undefined,
    completeTask: async () => undefined,
    failTask: async () => undefined,
  };
  return {
    context: {
      user: options.userId ? { userId: options.userId } : null,
      taskService,
      req: { ip: options.ip ?? "203.0.113.5", headers: {} },
    } as any,
    created,
  };
}

const compare = (context: any) => (faceAuthMutations as any).compareFaces(null, { image1: 1, image2: 2 }, context);
const find = (context: any) => (faceAuthMutations as any).findFaceInCrowd(null, { target: 1, crowd: 2 }, context);
const verify = (context: any) =>
  (faceAuthMutations as any).verifyFaceInWorkspace(null, { image: Promise.resolve({}), workspaceId: "w" }, context);

function reset() {
  resetFaceToolLimits();
  engineCalls = 0;
}

async function aSignedInUserHasAnAllowanceAcrossAllThreeTools() {
  reset();
  const { context, created } = makeContext({ userId: "u1" });
  const tools = [compare, find, verify];
  for (let i = 0; i < SIGNED_IN_FACE_TOOL_LIMIT; i++) {
    await tools[i % 3](context);
  }
  assert.equal(engineCalls, SIGNED_IN_FACE_TOOL_LIMIT);
  const tasksBefore = created.length;

  const refusedCompare = await compare(context);
  assert.equal(refusedCompare.success, false);
  assert.match(refusedCompare.error, /too many/i);
  const refusedFind = await find(context);
  assert.equal(refusedFind.success, false);
  assert.match(refusedFind.error, /too many/i);
  const refusedVerify = await verify(context);
  assert.equal(refusedVerify.success, false);
  assert.match(refusedVerify.message, /too many/i);

  assert.equal(engineCalls, SIGNED_IN_FACE_TOOL_LIMIT, "the engine was not called for a refused request");
  assert.equal(created.length, tasksBefore, "no task record was created for a refused request");

  const other = makeContext({ userId: "u2" }).context;
  assert.equal((await compare(other)).success, true, "another user is not affected");
}

async function anonymousCallersAreLimitedByNetworkAndMoreTightly() {
  reset();
  const caller = makeContext({ ip: "203.0.113.5" }).context;
  for (let i = 0; i < ANONYMOUS_FACE_TOOL_LIMIT; i++) assert.equal((await compare(caller)).success, true);
  assert.match((await compare(caller)).error, /too many/i);

  const sameNetworkOtherAddress = makeContext({ ip: "203.0.113.5" }).context;
  assert.match((await find(sameNetworkOtherAddress)).error, /too many/i);

  const elsewhere = makeContext({ ip: "198.51.100.7" }).context;
  assert.equal((await compare(elsewhere)).success, true);
  assert.ok(ANONYMOUS_FACE_TOOL_LIMIT < SIGNED_IN_FACE_TOOL_LIMIT);
}

async function anonymousCallersInOneIpv6NetworkShareOneAllowance() {
  reset();
  for (let i = 0; i < ANONYMOUS_FACE_TOOL_LIMIT; i++) {
    assert.equal((await compare(makeContext({ ip: `2001:db8:7:7::${i + 1}` }).context)).success, true);
  }
  assert.match((await compare(makeContext({ ip: "2001:db8:7:7:abcd::1" }).context)).error, /too many/i, "another address of the same /64");
  assert.equal((await compare(makeContext({ ip: "2001:db8:7:8::1" }).context)).success, true, "a different network");
}

async function aSignedInUserIsNotCountedAgainstTheirAddress() {
  reset();
  const anonymous = makeContext({ ip: "203.0.113.5" }).context;
  for (let i = 0; i < ANONYMOUS_FACE_TOOL_LIMIT; i++) await compare(anonymous);
  const signedIn = makeContext({ userId: "u9", ip: "203.0.113.5" }).context;
  assert.equal((await compare(signedIn)).success, true);
}

async function main() {
  await aSignedInUserHasAnAllowanceAcrossAllThreeTools();
  await anonymousCallersAreLimitedByNetworkAndMoreTightly();
  await anonymousCallersInOneIpv6NetworkShareOneAllowance();
  await aSignedInUserIsNotCountedAgainstTheirAddress();
  console.log("faceToolLimits tests passed");
}

main().then(() => process.exit(0), (error) => {
  console.error(error);
  process.exit(1);
});
