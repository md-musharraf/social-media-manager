"use client";

import { CheckCircle2, MessageSquare } from "lucide-react";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

function ApproveContent() {
  const params = useParams<{ postId: string }>();
  const searchParams = useSearchParams();
  const hasToken = Boolean(searchParams.get("token"));
  const [comment, setComment] = useState("");
  const [decision, setDecision] = useState<"approved" | "changes_requested" | null>(null);

  return (
    <main className="min-h-screen bg-canvas flex items-center justify-center p-6">
      <div className="w-full max-w-[540px] bg-card border border-line rounded-[16px] p-6 flex flex-col gap-5">
        <div className="flex items-center justify-between gap-3 pb-4 border-b border-line">
          <div>
            <p className="text-[12px] font-mono text-ink-muted">Client review</p>
            <h1 className="text-[20px] font-medium text-ink mt-1">
              Draft {params.postId}
            </h1>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[12px] font-mono text-ink-secondary">
            <span className={`w-1.5 h-1.5 rounded-full ${hasToken ? "bg-ok" : "bg-bad"}`} />
            {hasToken ? "Token present" : "Missing token"}
          </span>
        </div>

        <div className="bg-rail border border-line rounded-[12px] p-4 flex flex-col gap-2">
          <p className="text-[12px] font-mono text-ambercue">Preview</p>
          <p className="text-[14px] leading-[1.55] text-ink">
            Ek hi master draft likho aur har platform ke native limit, tone aur first-comment rules ke saath schedule karo.
          </p>
          <p className="text-[12px] font-mono text-ink-muted pt-1">
            Channels: Bluesky, Mastodon, Instagram, LinkedIn
          </p>
        </div>

        {decision ? (
          <div className="bg-rail border border-line rounded-[10px] p-4 flex items-center gap-3">
            <CheckCircle2 className="w-4 h-4 text-ok shrink-0" strokeWidth={1.5} />
            <div className="text-[13px] text-ink">
              Recorded locally:{" "}
              <span className="font-mono">
                {decision === "approved" ? "approved" : "changes_requested"}
              </span>
              {comment ? ` — ${comment}` : ""}
            </div>
          </div>
        ) : (
          <>
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] text-ink-secondary inline-flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5" strokeWidth={1.5} />
                Note for the team (optional)
              </span>
              <textarea
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Any copy edits or timing changes."
                className="w-full p-3 rounded-[8px] bg-raised border border-line text-[13px] text-ink placeholder:text-ink-muted focus:outline-none focus:border-ambercue"
              />
            </label>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={!hasToken}
                onClick={() => setDecision("approved")}
                className="h-9 px-4 rounded-[8px] bg-ambercue hover:bg-ambercue-hover text-[#141415] text-[13px] font-medium transition-colors disabled:opacity-40"
              >
                Approve draft
              </button>
              <button
                type="button"
                disabled={!hasToken}
                onClick={() => setDecision("changes_requested")}
                className="h-9 px-4 rounded-[8px] bg-raised border border-line text-[13px] text-ink-secondary hover:text-ink transition-colors disabled:opacity-40"
              >
                Request changes
              </button>
            </div>
          </>
        )}
        <p className="text-[12px] text-ink-muted">
          This preview runs without a database session. Wire approval_tokens in PostgreSQL for persisted client decisions.
        </p>
      </div>
    </main>
  );
}

export default function ApprovePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-canvas" />}>
      <ApproveContent />
    </Suspense>
  );
}
