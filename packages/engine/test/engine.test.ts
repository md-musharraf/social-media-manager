import assert from "node:assert/strict";
import test from "node:test";
import { PlatformError, createDefaultRegistry } from "@smms/platforms";
import {
  buildStorySequenceSchedule,
  evaluateGrowthRules,
  findExpiringAccounts,
  issueApprovalLink,
  publishWithRetry,
  rankEvergreenCandidates,
  repurposeContent,
  verifyApprovalToken,
} from "../src/index.js";

test("publishWithRetry retries transient failures and calls DLQ when exhausted", async () => {
  const registry = createDefaultRegistry();
  let calls = 0;
  const sleeps: number[] = [];

  const outcome = await publishWithRetry(
    registry,
    "bluesky",
    { idempotencyKey: "k-ok", format: "POST", caption: "Hello retry" },
    { identifier: "a", appPassword: "b" },
    {
      fetchImpl: async (url) => {
        calls += 1;
        if (calls === 1) throw new Error("temporary network drop");
        if (String(url).endsWith(".createSession")) {
          return new Response(JSON.stringify({ did: "did:1", accessJwt: "jwt", handle: "u" }), {
            status: 200,
          });
        }
        return new Response(
          JSON.stringify({ uri: "at://did:1/app.bsky.feed.post/p1", cid: "c1" }),
          { status: 200 },
        );
      },
    },
    { maxAttempts: 3, baseDelayMs: 50, sleep: async (ms) => { sleeps.push(ms); } },
  );
  assert.equal(outcome.status, "published");
  assert.equal(outcome.attempts.length, 2);
  assert.deepEqual(sleeps, [50]);

  let dlqCalled = false;
  const failed = await publishWithRetry(
    registry,
    "discord",
    { idempotencyKey: "k-fail", format: "POST", caption: "Fail" },
    { webhookUrl: "https://discord.com/api/webhooks/1/secret" },
    {
      fetchImpl: async () => new Response("rate limited", { status: 429 }),
    },
    {
      maxAttempts: 2,
      baseDelayMs: 25,
      sleep: async () => {},
      onDeadLetter: () => {
        dlqCalled = true;
      },
    },
  );
  assert.equal(failed.status, "failed");
  assert.equal(dlqCalled, true);
  assert.equal(failed.attempts.length, 2);
});

test("publishWithRetry does not retry parent post when only first comment fails", async () => {
  const registry = createDefaultRegistry();
  let calls = 0;
  const outcome = await publishWithRetry(
    registry,
    "mastodon",
    {
      idempotencyKey: "m-partial",
      format: "POST",
      caption: "Parent post",
      firstCommentText: "Reply link",
    },
    { instanceUrl: "https://mastodon.social", accessToken: "tok" },
    {
      fetchImpl: async () => {
        calls += 1;
        if (calls === 1) {
          return new Response(JSON.stringify({ id: "p-1" }), { status: 200 });
        }
        return new Response("boom", { status: 500 });
      },
    },
    { maxAttempts: 3, sleep: async () => {} },
  );
  assert.equal(outcome.status, "partially_published");
  assert.equal(outcome.result?.externalPostId, "p-1");
  assert.equal(calls, 2);
});

test("publishWithRetry stops immediately on non-retryable PlatformError", async () => {
  const registry = createDefaultRegistry();
  const outcome = await publishWithRetry(
    registry,
    "bluesky",
    { idempotencyKey: "k-val", format: "POST", caption: "x".repeat(400) },
    {},
    { dryRun: true },
    { maxAttempts: 3, sleep: async () => { throw new Error("should not sleep"); } },
  );
  assert.equal(outcome.status, "failed");
  assert.equal(outcome.attempts.length, 1);
  assert.equal(outcome.lastError?.includes("Pre-flight validation failed"), true);
});

test("findExpiringAccounts flags expiring and expired tokens with cooldown", () => {
  const now = new Date("2026-12-25T00:00:00Z");
  const alerts = findExpiringAccounts(
    [
      {
        id: "a1",
        workspaceId: "w1",
        platform: "instagram",
        displayName: "IG Main",
        expiresAt: new Date("2026-12-28T00:00:00Z"),
        expiryAlertSentAt: null,
      },
      {
        id: "a2",
        workspaceId: "w1",
        platform: "linkedin",
        displayName: "LI Brand",
        expiresAt: new Date("2026-12-24T00:00:00Z"),
        expiryAlertSentAt: null,
      },
      {
        id: "a3",
        workspaceId: "w1",
        platform: "threads",
        displayName: "Already Alerted",
        expiresAt: new Date("2026-12-26T00:00:00Z"),
        expiryAlertSentAt: new Date("2026-12-24T20:00:00Z"),
      },
    ],
    now,
    7,
    24,
  );
  assert.equal(alerts.length, 2);
  assert.equal(alerts[0]?.healthStatus, "expiring_soon");
  assert.equal(alerts[0]?.daysRemaining, 3);
  assert.equal(alerts[1]?.healthStatus, "expired");
});

test("rankEvergreenCandidates prioritizes saves/shares and respects cooldown", () => {
  const now = new Date("2026-12-25T00:00:00Z");
  const ranked = rankEvergreenCandidates(
    [
      {
        postId: "old-winner",
        platform: "linkedin",
        publishedAt: new Date("2026-08-01T00:00:00Z"),
        caption: "High saves",
        reach: 1000,
        likes: 20,
        comments: 10,
        shares: 15,
        saves: 30,
      },
      {
        postId: "too-new",
        platform: "instagram",
        publishedAt: new Date("2026-12-10T00:00:00Z"),
        caption: "Recent",
        reach: 1000,
        likes: 200,
        comments: 50,
        shares: 50,
        saves: 50,
      },
      {
        postId: "recently-recycled",
        platform: "bluesky",
        publishedAt: new Date("2026-05-01T00:00:00Z"),
        lastRecycledAt: new Date("2026-12-01T00:00:00Z"),
        caption: "Cooldown active",
        reach: 1000,
        likes: 50,
        comments: 10,
        shares: 10,
        saves: 10,
      },
    ],
    { now },
  );
  assert.equal(ranked.length, 1);
  assert.equal(ranked[0]?.postId, "old-winner");
});

test("buildStorySequenceSchedule spaces slides accurately", () => {
  const schedule = buildStorySequenceSchedule(
    [
      { id: "s1", role: "hook", text: "Problem" },
      { id: "s2", role: "value", text: "Solution" },
      { id: "s3", role: "cta", text: "Reply GUIDE" },
    ],
    "2026-12-26T09:00:00.000Z",
    90,
  );
  assert.equal(schedule[0]?.scheduledAt, "2026-12-26T09:00:00.000Z");
  assert.equal(schedule[1]?.scheduledAt, "2026-12-26T10:30:00.000Z");
  assert.equal(schedule[2]?.offsetMinutes, 180);
});

test("repurposeContent runs deterministic local templates and keeps X link-free", async () => {
  const out = await repurposeContent({
    sourceText: "Launch one post across every free social API without per-channel pricing.",
    platforms: ["x", "linkedin", "bluesky"],
    language: "hinglish",
    linkUrl: "https://example.com/smms",
  });
  assert.equal(out.mode, "local_template");
  const xDraft = out.drafts.find((d) => d.platform === "x");
  assert.equal(xDraft?.caption.includes("https://"), false);
  assert.equal(xDraft?.firstCommentText, "Link: https://example.com/smms");
});

test("approval links hash at rest and reject expired, reused, or tampered tokens", () => {
  const now = new Date("2026-12-25T10:00:00Z");
  const issued = issueApprovalLink("https://smms.example", "post-1", 24, now);
  assert.equal(issued.tokenHash.includes(issued.token), false);
  assert.equal(verifyApprovalToken(issued.token, issued.tokenHash, issued.expiresAt, null, now).valid, true);
  assert.equal(
    verifyApprovalToken("wrong-token", issued.tokenHash, issued.expiresAt, null, now).reason,
    "mismatch",
  );
  assert.equal(
    verifyApprovalToken(issued.token, issued.tokenHash, issued.expiresAt, now, now).reason,
    "already_used",
  );
  assert.equal(
    verifyApprovalToken(
      issued.token,
      issued.tokenHash,
      issued.expiresAt,
      null,
      new Date("2026-12-27T10:00:00Z"),
    ).reason,
    "expired",
  );
});

test("evaluateGrowthRules checks thresholds and comment keyword triggers", () => {
  const triggered = evaluateGrowthRules(
    [
      {
        id: "r1",
        name: "Reel auto plug",
        enabled: true,
        metric: "views",
        threshold: 10000,
        action: "auto_plug_first_comment",
      },
      {
        id: "r2",
        name: "Guide DM funnel",
        enabled: true,
        metric: "comments",
        threshold: 1,
        action: "send_comment_dm",
        keyword: "GUIDE",
      },
      {
        id: "r3",
        name: "Disabled rule",
        enabled: false,
        metric: "likes",
        threshold: 1,
        action: "repost_story",
      },
    ],
    {
      views: 12500,
      likes: 400,
      saves: 90,
      comments: 15,
      shares: 30,
      incomingCommentText: "Please send the guide",
    },
  );
  assert.deepEqual(
    triggered.map((t) => t.ruleId),
    ["r1", "r2"],
  );
  // keep PlatformError imported usage verified
  assert.equal(new PlatformError("bluesky", "x").platform, "bluesky");
});
