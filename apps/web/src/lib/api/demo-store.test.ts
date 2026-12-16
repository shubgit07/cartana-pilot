import { beforeEach, describe, expect, it } from "vitest";
import type {
  JobStatusView,
  PRTrustBrief,
  ProjectDetail,
  ProjectSummary,
  RepositoryConnectResult,
  RequirementSummary,
  SourceSummary,
  VerificationRunSummary,
} from "@cartana/shared";
import { handleDemoRequest, resetDemoStore } from "./demo-store";

describe("demo-store", () => {
  beforeEach(() => {
    resetDemoStore();
  });

  it("lists seeded projects and supports create, get, and delete", async () => {
    const initial = await handleDemoRequest<{ projects: ProjectSummary[] }>("/projects");
    expect(initial.projects.length).toBeGreaterThanOrEqual(2);

    const created = await handleDemoRequest<{ project: ProjectSummary }>("/projects", {
      method: "POST",
      body: JSON.stringify({ name: "Billing Spec", description: "Stripe checkout rules" }),
    });
    expect(created.project.name).toBe("Billing Spec");

    const fetched = await handleDemoRequest<{ project: ProjectDetail }>(
      `/projects/${created.project.id}`
    );
    expect(fetched.project.description).toBe("Stripe checkout rules");
    expect(fetched.project.sources).toEqual([]);

    await handleDemoRequest<void>(`/projects/${created.project.id}`, { method: "DELETE" });
    const afterDelete = await handleDemoRequest<{ projects: ProjectSummary[] }>("/projects");
    expect(afterDelete.projects.some((p) => p.id === created.project.id)).toBe(false);
  });

  it("extracts requirements from pasted notes and transitions source status to processed", async () => {
    const { project } = await handleDemoRequest<{ project: ProjectSummary }>("/projects", {
      method: "POST",
      body: JSON.stringify({ name: "Notes Demo" }),
    });

    const { source } = await handleDemoRequest<{ source: SourceSummary }>(
      `/projects/${project.id}/sources/text`,
      {
        method: "POST",
        body: JSON.stringify({
          filename: "api-spec.md",
          content: "- Validate webhook signatures using HMAC SHA-256\n- Return HTTP 401 when signature header is missing",
        }),
      }
    );
    expect(source.status).toBe("processing");

    const poll1 = await handleDemoRequest<{ status: JobStatusView }>(
      `/projects/${project.id}/sources/${source.id}/status`
    );
    expect(poll1.status.status).toBe("processing");

    const poll2 = await handleDemoRequest<{ status: JobStatusView }>(
      `/projects/${project.id}/sources/${source.id}/status`
    );
    expect(poll2.status.status).toBe("processed");
    expect(poll2.status.stage).toBe("ready");

    const { requirements } = await handleDemoRequest<{ requirements: RequirementSummary[] }>(
      `/projects/${project.id}/requirements`
    );
    expect(requirements.length).toBe(2);
    expect(requirements[0]?.state).toBe("suggested");

    const updated = await handleDemoRequest<{ requirement: RequirementSummary }>(
      `/projects/${project.id}/requirements/${requirements[0].id}`,
      { method: "PATCH", body: JSON.stringify({ state: "accepted" }) }
    );
    expect(updated.requirement.state).toBe("accepted");
  });

  it("connects a repository and verifies a raw diff against requirements", async () => {
    const connect = await handleDemoRequest<RepositoryConnectResult>(
      "/projects/proj-campus-portal/repository/connect",
      {
        method: "POST",
        body: JSON.stringify({ repoUrl: "https://github.com/acme/demo-repo" }),
      }
    );
    expect(connect.displayName).toBe("acme/demo-repo");

    const verify = await handleDemoRequest<{ brief: PRTrustBrief; fromCache: boolean }>(
      "/projects/proj-campus-portal/audit/verify-pr",
      {
        method: "POST",
        body: JSON.stringify({
          specText: "- Validate webhook signature with HMAC",
          rawDiff: [
            "diff --git a/src/webhook.ts b/src/webhook.ts",
            "+++ b/src/webhook.ts",
            "+export function verifyWebhookSignature(sig: string) {",
            "+  return verifyHmac(sig);",
            "+}",
          ].join("\n"),
        }),
      }
    );

    expect(verify.fromCache).toBe(false);
    expect(verify.brief.coverageScore).toBe(100);
    expect(verify.brief.verdicts[0]?.evidenceFile).toBe("src/webhook.ts");
    expect(verify.brief.verdicts[0]?.evidenceVerified).toBe(true);

    const { runs } = await handleDemoRequest<{ runs: VerificationRunSummary[] }>(
      "/projects/proj-campus-portal/audit/runs"
    );
    expect(runs[0]?.id).toBe(verify.brief.id);
  });
});
