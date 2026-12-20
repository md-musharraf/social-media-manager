import assert from "node:assert/strict";
import test from "node:test";
import { extractHashtags, extractUrls, runPreflightChecks } from "../src/preflight.js";

test("extractUrls and extractHashtags handle Hinglish and Unicode tags", () => {
  const text = "Check out https://example.com/demo #StartupIndia #tech2026 #हिंदी";
  assert.deepEqual(extractUrls(text), ["https://example.com/demo"]);
  assert.deepEqual(extractHashtags(text), ["#StartupIndia", "#tech2026", "#हिंदी"]);
});

test("runPreflightChecks catches banned brand words as errors", () => {
  const issues = runPreflightChecks({
    platform: "bluesky",
    format: "POST",
    text: "This is a guaranteed profit trick!",
    bannedWords: ["guaranteed profit"],
  });
  assert.equal(issues.some((i) => i.code === "BRAND_BANNED_WORD" && i.severity === "error"), true);
});

test("runPreflightChecks warns on X link API cost and LinkedIn link placement", () => {
  const xIssues = runPreflightChecks({
    platform: "x",
    format: "POST",
    text: "Read our guide https://example.com",
  });
  assert.equal(xIssues.some((i) => i.code === "X_LINK_API_COST_WARNING"), true);

  const liIssues = runPreflightChecks({
    platform: "linkedin",
    format: "POST",
    text: "New launch https://example.com",
  });
  assert.equal(liIssues.some((i) => i.code === "LINK_IN_MAIN_CAPTION"), true);

  const liWithFirstComment = runPreflightChecks({
    platform: "linkedin",
    format: "POST",
    text: "New launch https://example.com",
    firstCommentText: "Link: https://example.com",
  });
  assert.equal(liWithFirstComment.some((i) => i.code === "LINK_IN_MAIN_CAPTION"), false);
});

test("runPreflightChecks warns on excessive uppercase and hashtag overload", () => {
  const tags = Array.from({ length: 18 }, (_, i) => `#tag${i}`).join(" ");
  const issues = runPreflightChecks({
    platform: "instagram",
    format: "REEL",
    text: `BUY NOW RIGHT NOW EVERYTHING IS FREE ${tags}`,
  });
  assert.equal(issues.some((i) => i.code === "HASHTAG_OVERLOAD"), true);
  assert.equal(issues.some((i) => i.code === "EXCESSIVE_CAPS"), true);
});
