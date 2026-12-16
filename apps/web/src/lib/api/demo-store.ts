import {
  EMBEDDING_DIM,
  type ChangedFileSummary,
  type GitHubCommitItem,
  type GitHubPullItem,
  type JobStatusView,
  type PRRiskAlert,
  type PRTrustBrief,
  type PRTrustLevel,
  type ProjectDetail,
  type ProjectSummary,
  type RepositoryConnectResult,
  type RepositoryFileStatus,
  type RepositoryStatus,
  type RequirementOrigin,
  type RequirementState,
  type RequirementSummary,
  type RequirementVerificationVerdict,
  type SourceKind,
  type SourceSummary,
  type VerificationRunSummary,
  type VerificationVerdictStatus,
  type VerifyPRInput,
} from "@cartana/shared";
import { ApiError } from "./errors";

const STORAGE_KEY = "cartana:demo:store:v1";
const SESSION_DEMO_KEY = "cartana_demo_mode";

interface DemoProjectRecord {
  project: ProjectSummary;
  sources: SourceSummary[];
  requirements: RequirementSummary[];
  repository: RepositoryStatus;
  pulls: GitHubPullItem[];
  commits: GitHubCommitItem[];
  runs: PRTrustBrief[];
}

interface DemoState {
  projects: Record<string, DemoProjectRecord>;
  sourcePolls: Record<string, number>;
}

let memoryState: DemoState | null = null;

/**
 * Returns true when the app should run against the in-browser demo store
 * instead of calling a backend API.
 */
export function isDemoMode(): boolean {
  if (process.env.NEXT_PUBLIC_DEMO_MODE === "true") {
    return true;
  }
  if (typeof window === "undefined") {
    return false;
  }
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get("demo") === "1") {
      window.sessionStorage.setItem(SESSION_DEMO_KEY, "1");
      return true;
    }
    if (params.get("demo") === "0") {
      window.sessionStorage.removeItem(SESSION_DEMO_KEY);
      return false;
    }
    return window.sessionStorage.getItem(SESSION_DEMO_KEY) === "1";
  } catch {
    return false;
  }
}

function nowIso(offsetMinutes = 0): string {
  return new Date(Date.now() + offsetMinutes * 60_000).toISOString();
}

function makeId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function createInitialState(): DemoState {
  const campusId = "proj-campus-portal";
  const packetId = "proj-packet-tools";

  const campusSources: SourceSummary[] = [
    {
      id: "src-campus-auth",
      projectId: campusId,
      filename: "auth-and-profile-spec.md",
      kind: "text",
      status: "processed",
      errorMessage: null,
      createdAt: nowIso(-240),
      chunkCount: 14,
    },
    {
      id: "src-campus-a11y",
      projectId: campusId,
      filename: "accessibility-audit-notes.txt",
      kind: "text",
      status: "processed",
      errorMessage: null,
      createdAt: nowIso(-180),
      chunkCount: 8,
    },
  ];

  const campusRequirements: RequirementSummary[] = [
    {
      id: "req-campus-1",
      projectId: campusId,
      title: "Keyboard users can focus and activate the profile menu trigger",
      description:
        "Use a native <button> element for the profile menu trigger so Tab focuses it and Enter/Space toggles the menu.",
      origin: "ai",
      state: "accepted",
      sourceLinks: [{ sourceId: "src-campus-a11y", filename: "accessibility-audit-notes.txt" }],
      createdAt: nowIso(-175),
      updatedAt: nowIso(-150),
    },
    {
      id: "req-campus-2",
      projectId: campusId,
      title: "Expire MFA recovery codes immediately after single use",
      description:
        "Consume each recovery code atomically inside the verification transaction so concurrent requests cannot reuse it.",
      origin: "ai",
      state: "accepted",
      sourceLinks: [{ sourceId: "src-campus-auth", filename: "auth-and-profile-spec.md" }],
      createdAt: nowIso(-170),
      updatedAt: nowIso(-140),
    },
    {
      id: "req-campus-3",
      projectId: campusId,
      title: "Rotate session cookie identifier after password or MFA change",
      description:
        "Invalidate prior session tokens in Redis and issue a fresh HttpOnly, Secure session cookie.",
      origin: "ai",
      state: "accepted",
      sourceLinks: [{ sourceId: "src-campus-auth", filename: "auth-and-profile-spec.md" }],
      createdAt: nowIso(-165),
      updatedAt: nowIso(-120),
    },
    {
      id: "req-campus-4",
      projectId: campusId,
      title: "Log audit event when user revokes active sessions",
      description: "Record userId, IP, and timestamp in the security audit stream.",
      origin: "ai",
      state: "suggested",
      sourceLinks: [{ sourceId: "src-campus-auth", filename: "auth-and-profile-spec.md" }],
      createdAt: nowIso(-160),
      updatedAt: nowIso(-160),
    },
  ];

  const campusBrief: PRTrustBrief = {
    id: "run-campus-42",
    projectId: campusId,
    title: "PR #42: Open the profile menu with a keyboard & harden MFA recovery",
    coverageScore: 75,
    trustLevel: "medium",
    summary:
      "The profile menu trigger was converted to a native button and recovery codes are invalidated on use, but session rotation on password change has no supporting test coverage.",
    totalRequirements: 4,
    coveredCount: 2,
    partialCount: 2,
    missingCount: 0,
    evidenceVerifiedCount: 3,
    evidenceUnverifiedCount: 0,
    verdicts: [
      {
        reqId: "req-campus-1",
        title: "Keyboard users can focus and activate the profile menu trigger",
        status: "covered",
        confidence: "high",
        evidenceFile: "src/components/ProfileMenu.tsx",
        evidenceSnippet: "+      <button type=\"button\" onClick={openMenu} aria-expanded={open}>\n+        Profile\n+      </button>",
        evidenceVerified: true,
        rationale: "Replaced clickable <div> with a native <button> supporting Tab, Enter, and Space.",
      },
      {
        reqId: "req-campus-2",
        title: "Expire MFA recovery codes immediately after single use",
        status: "covered",
        confidence: "high",
        evidenceFile: "src/services/mfa.ts",
        evidenceSnippet: "+  const deleted = await tx.recoveryCode.deleteMany({ where: { id: match.id, usedAt: null } });\n+  if (deleted.count !== 1) throw new UnauthorizedError(\"Code already used\");",
        evidenceVerified: true,
        rationale: "Recovery code consumption uses an atomic delete-where-unused check.",
      },
      {
        reqId: "req-campus-3",
        title: "Rotate session cookie identifier after password or MFA change",
        status: "partial",
        confidence: "medium",
        evidenceFile: "src/services/session.ts",
        evidenceSnippet: "+  await rotateSessionToken(ctx.userId);",
        evidenceVerified: true,
        rationale: "Session rotation is called on MFA update, but password-reset path was not modified in this diff.",
      },
      {
        reqId: "req-campus-4",
        title: "Log audit event when user revokes active sessions",
        status: "partial",
        confidence: "low",
        evidenceFile: null,
        evidenceSnippet: null,
        evidenceVerified: null,
        rationale: "No audit logger call observed in session revocation helper.",
      },
    ],
    riskAlerts: [
      {
        kind: "no_tests",
        severity: "warning",
        title: "No automated test changes included",
        description:
          "Auth and keyboard accessibility behavior changed without corresponding unit or integration test updates.",
        affectedFiles: ["src/components/ProfileMenu.tsx", "src/services/mfa.ts"],
      },
    ],
    changedFilesSummary: [
      { filename: "src/components/ProfileMenu.tsx", status: "modified", additions: 8, deletions: 4 },
      { filename: "src/services/mfa.ts", status: "modified", additions: 14, deletions: 3 },
      { filename: "src/services/session.ts", status: "modified", additions: 5, deletions: 1 },
    ],
    createdAt: nowIso(-45),
  };

  const packetSources: SourceSummary[] = [
    {
      id: "src-packet-spec",
      projectId: packetId,
      filename: "parser-boundary-spec.md",
      kind: "text",
      status: "processed",
      errorMessage: null,
      createdAt: nowIso(-500),
      chunkCount: 6,
    },
  ];

  const packetRequirements: RequirementSummary[] = [
    {
      id: "req-packet-1",
      projectId: packetId,
      title: "Return early without reading bytes when the packet buffer is empty",
      description: "Check length === 0 before indexing buffer[0].",
      origin: "ai",
      state: "accepted",
      sourceLinks: [{ sourceId: "src-packet-spec", filename: "parser-boundary-spec.md" }],
      createdAt: nowIso(-490),
      updatedAt: nowIso(-480),
    },
    {
      id: "req-packet-2",
      projectId: packetId,
      title: "Reject truncated packet headers with EINVAL",
      description: "Validate minimum 4-byte header length before decoding payload size.",
      origin: "ai",
      state: "accepted",
      sourceLinks: [{ sourceId: "src-packet-spec", filename: "parser-boundary-spec.md" }],
      createdAt: nowIso(-490),
      updatedAt: nowIso(-480),
    },
  ];

  const packetBrief: PRTrustBrief = {
    id: "run-packet-16",
    projectId: packetId,
    title: "PR #16: Guard empty input buffer in packet reader",
    coverageScore: 100,
    trustLevel: "high",
    summary: "Both boundary requirements are satisfied and backed by verified diff evidence.",
    totalRequirements: 2,
    coveredCount: 2,
    partialCount: 0,
    missingCount: 0,
    evidenceVerifiedCount: 2,
    evidenceUnverifiedCount: 0,
    verdicts: [
      {
        reqId: "req-packet-1",
        title: "Return early without reading bytes when the packet buffer is empty",
        status: "covered",
        confidence: "high",
        evidenceFile: "src/reader.c",
        evidenceSnippet: "+  if (len == 0) return PARSE_EMPTY;\n   uint8_t tag = buffer[0];",
        evidenceVerified: true,
        rationale: "Empty buffer guard precedes the first byte dereference.",
      },
      {
        reqId: "req-packet-2",
        title: "Reject truncated packet headers with EINVAL",
        status: "covered",
        confidence: "high",
        evidenceFile: "src/reader.c",
        evidenceSnippet: "+  if (len < 4) return -EINVAL;",
        evidenceVerified: true,
        rationale: "Header size validation added immediately after empty guard.",
      },
    ],
    riskAlerts: [],
    changedFilesSummary: [
      { filename: "src/reader.c", status: "modified", additions: 6, deletions: 1 },
      { filename: "tests/reader_test.c", status: "modified", additions: 18, deletions: 0 },
    ],
    createdAt: nowIso(-300),
  };

  return {
    projects: {
      [campusId]: {
        project: {
          id: campusId,
          name: "Campus Portal — Auth & Profile",
          description: "Student portal keyboard accessibility and MFA recovery specification.",
          createdAt: nowIso(-250),
          sourceCount: campusSources.length,
        },
        sources: campusSources,
        requirements: campusRequirements,
        repository: {
          connected: true,
          repoUrl: "https://github.com/acme/campus-portal",
          commitSha: "a41e8bf91c23e4f50192837465abcdef12345678",
          refName: "main",
          indexedFilesCount: 5,
          codeChunksCount: 28,
          embeddingDim: EMBEDDING_DIM,
          status: "indexed",
          files: [
            { path: "src/components/ProfileMenu.tsx", language: "TypeScript", lineCount: 64, sizeBytes: 1840, chunksCount: 4 },
            { path: "src/services/mfa.ts", language: "TypeScript", lineCount: 142, sizeBytes: 4210, chunksCount: 8 },
            { path: "src/services/session.ts", language: "TypeScript", lineCount: 118, sizeBytes: 3560, chunksCount: 7 },
            { path: "src/routes/auth.ts", language: "TypeScript", lineCount: 95, sizeBytes: 2980, chunksCount: 6 },
            { path: "tests/profile-menu.test.tsx", language: "TypeScript", lineCount: 52, sizeBytes: 1520, chunksCount: 3 },
          ],
        },
        pulls: [
          {
            number: 42,
            title: "Open the profile menu with a keyboard & harden MFA recovery",
            headSha: "a41e8bf91c23e4f50192837465abcdef12345678",
            baseBranch: "main",
            updatedAt: nowIso(-45),
            url: "https://github.com/acme/campus-portal/pull/42",
            author: "maya-chen",
          },
          {
            number: 45,
            title: "Add audit logging for session revocation",
            headSha: "d29bc7182a44c50987654321fedcba9876543210",
            baseBranch: "main",
            updatedAt: nowIso(-15),
            url: "https://github.com/acme/campus-portal/pull/45",
            author: "alex-rivera",
          },
        ],
        commits: [
          {
            sha: "a41e8bf91c23e4f50192837465abcdef12345678",
            message: "fix(a11y): replace clickable div with button in ProfileMenu",
            author: "maya-chen",
            date: nowIso(-45),
            url: "https://github.com/acme/campus-portal/commit/a41e8bf",
          },
          {
            sha: "d29bc7182a44c50987654321fedcba9876543210",
            message: "feat(auth): atomic recovery code invalidation",
            author: "alex-rivera",
            date: nowIso(-90),
            url: "https://github.com/acme/campus-portal/commit/d29bc71",
          },
        ],
        runs: [campusBrief],
      },
      [packetId]: {
        project: {
          id: packetId,
          name: "Packet Tools — Buffer Safety",
          description: "C packet parser boundary and malformed input invariants.",
          createdAt: nowIso(-510),
          sourceCount: packetSources.length,
        },
        sources: packetSources,
        requirements: packetRequirements,
        repository: {
          connected: true,
          repoUrl: "https://github.com/acme/packet-tools",
          commitSha: "a420c8f11223344556677889900aabbccddeeff0",
          refName: "main",
          indexedFilesCount: 3,
          codeChunksCount: 12,
          embeddingDim: EMBEDDING_DIM,
          status: "indexed",
          files: [
            { path: "src/reader.c", language: "C", lineCount: 88, sizeBytes: 2410, chunksCount: 5 },
            { path: "src/lookup.cpp", language: "C++", lineCount: 74, sizeBytes: 2100, chunksCount: 4 },
            { path: "tests/reader_test.c", language: "C", lineCount: 62, sizeBytes: 1790, chunksCount: 3 },
          ],
        },
        pulls: [
          {
            number: 16,
            title: "Handle empty input in the packet reader",
            headSha: "a420c8f11223344556677889900aabbccddeeff0",
            baseBranch: "main",
            updatedAt: nowIso(-300),
            url: "https://github.com/acme/packet-tools/pull/16",
            author: "sam-patel",
          },
        ],
        commits: [
          {
            sha: "a420c8f11223344556677889900aabbccddeeff0",
            message: "fix: guard zero-length packet buffers before dereference",
            author: "sam-patel",
            date: nowIso(-300),
            url: "https://github.com/acme/packet-tools/commit/a420c8f",
          },
        ],
        runs: [packetBrief],
      },
    },
    sourcePolls: {},
  };
}

function loadState(): DemoState {
  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as DemoState;
        if (parsed && typeof parsed.projects === "object") {
          memoryState = parsed;
          return parsed;
        }
      }
    } catch {
      // Fall back to in-memory state if localStorage is unavailable.
    }
  }
  if (!memoryState) {
    memoryState = createInitialState();
    saveState(memoryState);
  }
  return memoryState;
}

function saveState(state: DemoState): void {
  memoryState = state;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota / privacy mode storage errors.
    }
  }
}

/** Reset the in-browser demo store (used by unit tests). */
export function resetDemoStore(): void {
  memoryState = createInitialState();
  saveState(memoryState);
}

function getRecord(state: DemoState, projectId: string): DemoProjectRecord {
  const record = state.projects[projectId];
  if (!record) {
    throw new ApiError(404, "not_found", "Project not found");
  }
  return record;
}

function inferSourceKind(filename: string, mimeType?: string): SourceKind {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".pdf") || mimeType === "application/pdf") {
    return "pdf";
  }
  if (
    lower.endsWith(".txt") ||
    lower.endsWith(".md") ||
    lower.endsWith(".markdown") ||
    (mimeType ?? "").startsWith("text/")
  ) {
    return "text";
  }
  throw new ApiError(422, "validation_error", `Unsupported file type: ${filename}`);
}

function extractRequirementsFromContent(
  projectId: string,
  source: SourceSummary,
  rawText: string
): RequirementSummary[] {
  const candidates = rawText
    .split(/\r?\n/)
    .map((line) => line.replace(/^[\s\-*•\d.)]+/, "").trim())
    .filter((line) => line.length >= 12 && !line.startsWith("#"))
    .slice(0, 6);

  const lines =
    candidates.length > 0
      ? candidates
      : [
          `Implement specification items described in ${source.filename}`,
          `Add validation and error handling for ${source.filename}`,
        ];

  const timestamp = nowIso();
  return lines.map((line) => ({
    id: makeId("req"),
    projectId,
    title: line.length > 110 ? `${line.slice(0, 107)}...` : line,
    description: line.length > 110 ? line : `Extracted from ${source.filename} (demo mode).`,
    origin: "ai" as RequirementOrigin,
    state: "suggested" as RequirementState,
    sourceLinks: [{ sourceId: source.id, filename: source.filename }],
    createdAt: timestamp,
    updatedAt: timestamp,
  }));
}

function parseDiffFiles(rawDiff: string): Array<{
  filename: string;
  additions: number;
  deletions: number;
  addedLines: string[];
}> {
  const files: Array<{
    filename: string;
    additions: number;
    deletions: number;
    addedLines: string[];
  }> = [];
  let current: (typeof files)[number] | null = null;

  for (const line of rawDiff.split(/\r?\n/)) {
    if (line.startsWith("+++ b/") || line.startsWith("+++ ")) {
      const path = line.replace(/^\+\+\+\s+(?:b\/)?/, "").trim();
      if (path && path !== "/dev/null") {
        current = { filename: path, additions: 0, deletions: 0, addedLines: [] };
        files.push(current);
      }
      continue;
    }
    if (!current) continue;
    if (line.startsWith("+") && !line.startsWith("+++")) {
      current.additions += 1;
      current.addedLines.push(line);
    } else if (line.startsWith("-") && !line.startsWith("---")) {
      current.deletions += 1;
    }
  }

  if (files.length === 0 && rawDiff.trim()) {
    const addedLines = rawDiff
      .split(/\r?\n/)
      .filter((l) => l.startsWith("+") || l.trim().length > 0)
      .slice(0, 8);
    files.push({
      filename: "src/changes.patch",
      additions: addedLines.length,
      deletions: 0,
      addedLines,
    });
  }

  return files;
}

function buildDemoBrief(record: DemoProjectRecord, input: VerifyPRInput): PRTrustBrief {
  const rawDiff = (input.rawDiff ?? "").trim();
  const prUrl = (input.githubPrUrl ?? "").trim();
  const specLines = (input.specText ?? "")
    .split(/\r?\n/)
    .map((l) => l.replace(/^[\s\-*•\d.)]+/, "").trim())
    .filter((l) => l.length > 5);

  const reqsToVerify: Array<{ id: string; title: string }> =
    specLines.length > 0
      ? specLines.map((title, idx) => ({ id: `spec-${idx + 1}`, title }))
      : record.requirements.map((r) => ({ id: r.id, title: r.title }));

  if (reqsToVerify.length === 0) {
    throw new ApiError(
      422,
      "validation_error",
      "Add at least one requirement or supply an inline spec before verifying."
    );
  }

  const parsedFiles = rawDiff
    ? parseDiffFiles(rawDiff)
    : [
        {
          filename: record.repository.files[0]?.path ?? "src/index.ts",
          additions: 14,
          deletions: 4,
          addedLines: [
            "+ export async function handleVerifiedAction(input: ValidatedInput) {",
            "+   if (!input) throw new ValidationError('Missing input');",
            "+   return { ok: true };",
            "+ }",
          ],
        },
      ];

  const changedFilesSummary: ChangedFileSummary[] = parsedFiles.map((f) => ({
    filename: f.filename,
    status: "modified",
    additions: f.additions,
    deletions: f.deletions,
  }));

  const verdicts: RequirementVerificationVerdict[] = reqsToVerify.map((req, index) => {
    const keywords = req.title
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 4);

    let matchedFile = parsedFiles.find((f) =>
      keywords.some(
        (kw) =>
          f.filename.toLowerCase().includes(kw) ||
          f.addedLines.some((l) => l.toLowerCase().includes(kw))
      )
    );

    if (!matchedFile && !rawDiff && index < Math.ceil(reqsToVerify.length * 0.75)) {
      matchedFile = parsedFiles[index % parsedFiles.length];
    }

    let status: VerificationVerdictStatus;
    let confidence: "high" | "medium" | "low";
    let evidenceSnippet: string | null = null;
    let evidenceVerified: boolean | null = null;
    let rationale: string;

    if (matchedFile) {
      const matchingLines = matchedFile.addedLines.filter((l) =>
        keywords.some((kw) => l.toLowerCase().includes(kw))
      );
      const snippetLines =
        matchingLines.length > 0 ? matchingLines.slice(0, 3) : matchedFile.addedLines.slice(0, 3);
      evidenceSnippet = snippetLines.join("\n") || null;
      evidenceVerified = evidenceSnippet !== null;
      status = matchingLines.length > 0 || !rawDiff ? "covered" : "partial";
      confidence = status === "covered" ? "high" : "medium";
      rationale =
        status === "covered"
          ? `Verified matching implementation in ${matchedFile.filename}.`
          : `Partial match found in ${matchedFile.filename}; confirm edge cases.`;
    } else {
      status = index % 3 === 1 ? "partial" : "missing";
      confidence = status === "partial" ? "low" : "high";
      rationale =
        status === "partial"
          ? "Related changes were detected, but direct requirement evidence was not found in the diff."
          : "No diff hunk addresses this requirement.";
    }

    return {
      reqId: req.id,
      title: req.title,
      status,
      confidence,
      evidenceFile: matchedFile?.filename ?? null,
      evidenceSnippet,
      evidenceVerified,
      rationale,
    };
  });

  const coveredCount = verdicts.filter((v) => v.status === "covered").length;
  const partialCount = verdicts.filter((v) => v.status === "partial").length;
  const missingCount = verdicts.filter((v) => v.status === "missing").length;
  const totalRequirements = verdicts.length;
  const coverageScore = Math.round(
    ((coveredCount + 0.5 * partialCount) / totalRequirements) * 100
  );

  const hasTests = parsedFiles.some((f) => /test|spec/i.test(f.filename));
  const riskAlerts: PRRiskAlert[] = [];
  if (!hasTests) {
    riskAlerts.push({
      kind: "no_tests",
      severity: "warning",
      title: "No test files modified",
      description: "Changed code has no accompanying test updates in this diff.",
      affectedFiles: parsedFiles.map((f) => f.filename),
    });
  }
  if (missingCount > 0) {
    riskAlerts.push({
      kind: "missing_backend_check",
      severity: missingCount >= 2 ? "critical" : "warning",
      title: `${missingCount} requirement${missingCount === 1 ? "" : "s"} unaddressed`,
      description: "One or more accepted requirements have no supporting changes in the diff.",
    });
  }

  const hasCritical = riskAlerts.some((a) => a.severity === "critical");
  const trustLevel: PRTrustLevel =
    coverageScore < 50 || hasCritical
      ? "low"
      : coverageScore >= 80 && missingCount === 0
        ? "high"
        : "medium";

  const prNumberMatch = prUrl.match(/\/pull\/(\d+)/);
  const title = prNumberMatch
    ? `PR #${prNumberMatch[1]} verification (Demo)`
    : rawDiff
      ? `Pasted diff verification (${parsedFiles[0]?.filename ?? "patch"})`
      : "Pull request verification (Demo)";

  return {
    id: makeId("run"),
    projectId: record.project.id,
    title,
    coverageScore,
    trustLevel,
    summary: `Demo audit checked ${totalRequirements} requirement${totalRequirements === 1 ? "" : "s"} across ${parsedFiles.length} changed file${parsedFiles.length === 1 ? "" : "s"}: ${coveredCount} covered, ${partialCount} partial, ${missingCount} missing.`,
    totalRequirements,
    coveredCount,
    partialCount,
    missingCount,
    evidenceVerifiedCount: verdicts.filter((v) => v.evidenceVerified === true).length,
    evidenceUnverifiedCount: verdicts.filter((v) => v.evidenceVerified === false).length,
    verdicts,
    riskAlerts,
    changedFilesSummary,
    createdAt: nowIso(),
  };
}

function parseJsonBody<T>(init?: RequestInit): T {
  if (!init?.body || typeof init.body !== "string") {
    return {} as T;
  }
  return JSON.parse(init.body) as T;
}

function toRunSummary(brief: PRTrustBrief, commitSha = "a41e8bf"): VerificationRunSummary {
  return {
    id: brief.id,
    title: brief.title,
    commitSha,
    coverageScore: brief.coverageScore,
    trustLevel: brief.trustLevel,
    totalRequirements: brief.totalRequirements,
    coveredCount: brief.coveredCount,
    missingCount: brief.missingCount,
    createdAt: brief.createdAt,
  };
}

function buildConnectedRepoState(repoUrl: string): {
  result: RepositoryConnectResult;
  status: RepositoryStatus;
  pulls: GitHubPullItem[];
  commits: GitHubCommitItem[];
} {
  const cleaned = repoUrl.trim().replace(/\/+$/, "").replace(/\.git$/, "");
  const match = cleaned.match(/^https?:\/\/github\.com\/([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)/i);
  if (!match) {
    throw new ApiError(
      422,
      "validation_error",
      "Enter a valid GitHub repository URL like https://github.com/owner/repo"
    );
  }
  const displayName = match[1];
  const commitSha = "f3c91a2b4d5e6f708192a3b4c5d6e7f8091a2b3c";
  const files: RepositoryFileStatus[] = [
    { path: "README.md", language: "Markdown", lineCount: 48, sizeBytes: 1420, chunksCount: 3 },
    { path: "src/index.ts", language: "TypeScript", lineCount: 92, sizeBytes: 2740, chunksCount: 6 },
    { path: "src/auth/verify.ts", language: "TypeScript", lineCount: 114, sizeBytes: 3320, chunksCount: 7 },
    { path: "tests/verify.test.ts", language: "TypeScript", lineCount: 76, sizeBytes: 2150, chunksCount: 4 },
  ];

  return {
    result: {
      connectionId: makeId("repo"),
      repoUrl: `https://github.com/${displayName}`,
      displayName,
      defaultBranch: "main",
      commitSha,
      filesIndexed: files.length,
      chunksCreated: files.reduce((sum, f) => sum + f.chunksCount, 0),
      skipped: [],
      upToDate: false,
    },
    status: {
      connected: true,
      repoUrl: `https://github.com/${displayName}`,
      commitSha,
      refName: "main",
      indexedFilesCount: files.length,
      codeChunksCount: files.reduce((sum, f) => sum + f.chunksCount, 0),
      embeddingDim: EMBEDDING_DIM,
      status: "indexed",
      files,
    },
    pulls: [
      {
        number: 12,
        title: `Harden request validation in ${displayName}`,
        headSha: commitSha,
        baseBranch: "main",
        updatedAt: nowIso(-20),
        url: `https://github.com/${displayName}/pull/12`,
        author: "demo-contributor",
      },
    ],
    commits: [
      {
        sha: commitSha,
        message: "feat: enforce validation and add regression tests",
        author: "demo-contributor",
        date: nowIso(-20),
        url: `https://github.com/${displayName}/commit/${commitSha.slice(0, 7)}`,
      },
    ],
  };
}

/** Handles JSON API calls against the in-browser demo store. */
export async function handleDemoRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const method = (init.method ?? "GET").toUpperCase();
  const [pathname, query = ""] = path.split("?");
  const state = loadState();

  // ---- Projects ----
  if (pathname === "/projects" && method === "GET") {
    const projects = Object.values(state.projects)
      .map((r) => ({ ...r.project, sourceCount: r.sources.length }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return { projects } as T;
  }

  if (pathname === "/projects" && method === "POST") {
    const body = parseJsonBody<{ name?: string; description?: string | null }>(init);
    const name = (body.name ?? "").trim();
    if (!name) {
      throw new ApiError(422, "validation_error", "Project name is required");
    }
    const id = makeId("proj");
    const project: ProjectSummary = {
      id,
      name,
      description: body.description?.trim() || null,
      createdAt: nowIso(),
      sourceCount: 0,
    };
    state.projects[id] = {
      project,
      sources: [],
      requirements: [],
      repository: {
        connected: false,
        repoUrl: null,
        commitSha: null,
        refName: null,
        indexedFilesCount: 0,
        codeChunksCount: 0,
        embeddingDim: EMBEDDING_DIM,
        status: "disconnected",
        files: [],
      },
      pulls: [],
      commits: [],
      runs: [],
    };
    saveState(state);
    return { project } as T;
  }

  const projectMatch = pathname.match(/^\/projects\/([^/]+)$/);
  if (projectMatch) {
    const projectId = decodeURIComponent(projectMatch[1]);
    const record = getRecord(state, projectId);
    if (method === "GET") {
      const detail: ProjectDetail = {
        ...record.project,
        sourceCount: record.sources.length,
        sources: record.sources,
      };
      return { project: detail } as T;
    }
    if (method === "DELETE") {
      delete state.projects[projectId];
      saveState(state);
      return undefined as T;
    }
  }

  // ---- Sources ----
  const sourcesMatch = pathname.match(/^\/projects\/([^/]+)\/sources$/);
  if (sourcesMatch && method === "GET") {
    const record = getRecord(state, decodeURIComponent(sourcesMatch[1]));
    return { sources: record.sources } as T;
  }

  const sourceTextMatch = pathname.match(/^\/projects\/([^/]+)\/sources\/text$/);
  if (sourceTextMatch && method === "POST") {
    const projectId = decodeURIComponent(sourceTextMatch[1]);
    const record = getRecord(state, projectId);
    const body = parseJsonBody<{ filename?: string; content?: string }>(init);
    const filename = (body.filename ?? "").trim() || "notes.txt";
    const content = (body.content ?? "").trim();
    if (!content) {
      throw new ApiError(422, "validation_error", "Source content cannot be empty");
    }
    const source: SourceSummary = {
      id: makeId("src"),
      projectId,
      filename,
      kind: inferSourceKind(filename, "text/plain"),
      status: "processing",
      errorMessage: null,
      createdAt: nowIso(),
      chunkCount: Math.max(2, Math.ceil(content.length / 400)),
    };
    record.sources.unshift(source);
    record.project.sourceCount = record.sources.length;
    record.requirements.unshift(...extractRequirementsFromContent(projectId, source, content));
    state.sourcePolls[source.id] = 0;
    saveState(state);
    return { source } as T;
  }

  const sourceStatusMatch = pathname.match(/^\/projects\/([^/]+)\/sources\/([^/]+)\/status$/);
  if (sourceStatusMatch && method === "GET") {
    const projectId = decodeURIComponent(sourceStatusMatch[1]);
    const sourceId = decodeURIComponent(sourceStatusMatch[2]);
    const record = getRecord(state, projectId);
    const source = record.sources.find((s) => s.id === sourceId);
    if (!source) {
      throw new ApiError(404, "not_found", "Source not found");
    }
    const polls = (state.sourcePolls[sourceId] ?? 2) + 1;
    state.sourcePolls[sourceId] = polls;

    if (source.status !== "processed" && polls >= 2) {
      source.status = "processed";
    }
    saveState(state);

    const statusView: JobStatusView =
      source.status === "processed"
        ? {
            sourceId,
            status: "processed",
            stage: "ready",
            chunksTotal: source.chunkCount,
            embedded: source.chunkCount,
            errorMessage: null,
          }
        : {
            sourceId,
            status: "processing",
            stage: polls === 1 ? "chunking" : "uploading",
            chunksTotal: source.chunkCount,
            embedded: Math.max(1, Math.floor(source.chunkCount / 2)),
            errorMessage: null,
          };
    return { status: statusView } as T;
  }

  const sourceItemMatch = pathname.match(/^\/projects\/([^/]+)\/sources\/([^/]+)$/);
  if (sourceItemMatch && method === "DELETE") {
    const projectId = decodeURIComponent(sourceItemMatch[1]);
    const sourceId = decodeURIComponent(sourceItemMatch[2]);
    const record = getRecord(state, projectId);
    record.sources = record.sources.filter((s) => s.id !== sourceId);
    record.project.sourceCount = record.sources.length;
    saveState(state);
    return undefined as T;
  }

  // ---- Requirements ----
  const reqListMatch = pathname.match(/^\/projects\/([^/]+)\/requirements$/);
  if (reqListMatch && method === "GET") {
    const record = getRecord(state, decodeURIComponent(reqListMatch[1]));
    return { requirements: record.requirements } as T;
  }

  const reqItemMatch = pathname.match(/^\/projects\/([^/]+)\/requirements\/([^/]+)$/);
  if (reqItemMatch) {
    const projectId = decodeURIComponent(reqItemMatch[1]);
    const reqId = decodeURIComponent(reqItemMatch[2]);
    const record = getRecord(state, projectId);
    const req = record.requirements.find((r) => r.id === reqId);
    if (!req) {
      throw new ApiError(404, "not_found", "Requirement not found");
    }
    if (method === "PATCH") {
      const body = parseJsonBody<{ title?: string; description?: string | null; state?: string }>(init);
      if (body.title !== undefined) req.title = body.title;
      if (body.description !== undefined) req.description = body.description;
      if (body.state !== undefined) req.state = body.state as RequirementState;
      req.updatedAt = nowIso();
      saveState(state);
      return { requirement: req } as T;
    }
    if (method === "DELETE") {
      record.requirements = record.requirements.filter((r) => r.id !== reqId);
      saveState(state);
      return undefined as T;
    }
  }

  // ---- Repository ----
  const repoStatusMatch = pathname.match(/^\/projects\/([^/]+)\/repository\/status$/);
  if (repoStatusMatch && method === "GET") {
    const record = getRecord(state, decodeURIComponent(repoStatusMatch[1]));
    return record.repository as T;
  }

  const repoConnectMatch = pathname.match(/^\/projects\/([^/]+)\/repository\/connect$/);
  if (repoConnectMatch && method === "POST") {
    const record = getRecord(state, decodeURIComponent(repoConnectMatch[1]));
    const body = parseJsonBody<{ repoUrl?: string }>(init);
    const connected = buildConnectedRepoState(body.repoUrl ?? "");
    record.repository = connected.status;
    record.pulls = connected.pulls;
    record.commits = connected.commits;
    saveState(state);
    return connected.result as T;
  }

  const repoResyncMatch = pathname.match(/^\/projects\/([^/]+)\/repository\/resync$/);
  if (repoResyncMatch && method === "POST") {
    const record = getRecord(state, decodeURIComponent(repoResyncMatch[1]));
    if (!record.repository.connected || !record.repository.repoUrl) {
      throw new ApiError(400, "not_connected", "No repository connected");
    }
    const connected = buildConnectedRepoState(record.repository.repoUrl);
    connected.result.upToDate = true;
    return connected.result as T;
  }

  const repoDisconnectMatch = pathname.match(/^\/projects\/([^/]+)\/repository\/connection$/);
  if (repoDisconnectMatch && method === "DELETE") {
    const record = getRecord(state, decodeURIComponent(repoDisconnectMatch[1]));
    record.repository = {
      connected: false,
      repoUrl: null,
      commitSha: null,
      refName: null,
      indexedFilesCount: 0,
      codeChunksCount: 0,
      embeddingDim: EMBEDDING_DIM,
      status: "disconnected",
      files: [],
    };
    record.pulls = [];
    record.commits = [];
    saveState(state);
    return undefined as T;
  }

  const repoPullsMatch = pathname.match(/^\/projects\/([^/]+)\/repository\/pulls$/);
  if (repoPullsMatch && method === "GET") {
    const record = getRecord(state, decodeURIComponent(repoPullsMatch[1]));
    return { pulls: record.pulls } as T;
  }

  const repoCommitsMatch = pathname.match(/^\/projects\/([^/]+)\/repository\/commits$/);
  if (repoCommitsMatch && method === "GET") {
    const record = getRecord(state, decodeURIComponent(repoCommitsMatch[1]));
    const limitParam = Number(new URLSearchParams(query).get("limit") ?? "10");
    const limit = Number.isFinite(limitParam) && limitParam > 0 ? limitParam : 10;
    return { commits: record.commits.slice(0, limit) } as T;
  }

  // ---- Audit / PR Verification ----
  const verifyMatch = pathname.match(/^\/projects\/([^/]+)\/audit\/verify-pr$/);
  if (verifyMatch && method === "POST") {
    const record = getRecord(state, decodeURIComponent(verifyMatch[1]));
    const body = parseJsonBody<VerifyPRInput>(init);
    const brief = buildDemoBrief(record, body);
    record.runs.unshift(brief);
    saveState(state);
    return { brief, fromCache: false } as T;
  }

  const runsListMatch = pathname.match(/^\/projects\/([^/]+)\/audit\/runs$/);
  if (runsListMatch && method === "GET") {
    const record = getRecord(state, decodeURIComponent(runsListMatch[1]));
    const commitSha = record.repository.commitSha?.slice(0, 7) ?? "a41e8bf";
    return { runs: record.runs.map((b) => toRunSummary(b, commitSha)) } as T;
  }

  const runItemMatch = pathname.match(/^\/projects\/([^/]+)\/audit\/runs\/([^/]+)$/);
  if (runItemMatch && method === "GET") {
    const record = getRecord(state, decodeURIComponent(runItemMatch[1]));
    const runId = decodeURIComponent(runItemMatch[2]);
    const brief = record.runs.find((r) => r.id === runId);
    if (!brief) {
      throw new ApiError(404, "not_found", "Verification run not found");
    }
    return brief as T;
  }

  throw new ApiError(404, "not_found", `Demo endpoint not implemented: ${method} ${pathname}`);
}

/** Handles multipart upload requests against the in-browser demo store. */
export async function handleDemoForm<T>(path: string, form: FormData): Promise<T> {
  const uploadMatch = path.match(/^\/projects\/([^/]+)\/sources$/);
  if (!uploadMatch) {
    throw new ApiError(404, "not_found", `Demo upload endpoint not implemented: ${path}`);
  }

  const projectId = decodeURIComponent(uploadMatch[1]);
  const state = loadState();
  const record = getRecord(state, projectId);

  const file = form.get("file");
  if (!(file instanceof File)) {
    throw new ApiError(422, "validation_error", "No file provided");
  }
  if (file.size === 0) {
    throw new ApiError(422, "validation_error", "Uploaded file is empty");
  }

  const kind = inferSourceKind(file.name, file.type);
  const textContent = kind === "text" ? await file.text() : "";

  const source: SourceSummary = {
    id: makeId("src"),
    projectId,
    filename: file.name,
    kind,
    status: "processing",
    errorMessage: null,
    createdAt: nowIso(),
    chunkCount: Math.max(3, Math.ceil(file.size / 600)),
  };
  record.sources.unshift(source);
  record.project.sourceCount = record.sources.length;
  record.requirements.unshift(...extractRequirementsFromContent(projectId, source, textContent));
  state.sourcePolls[source.id] = 0;
  saveState(state);

  return { source } as T;
}
