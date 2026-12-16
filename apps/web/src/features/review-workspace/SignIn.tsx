import Link from "next/link";
import { ArrowRight, Github, GitPullRequest } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Evidence } from "./Evidence";
import { examples } from "./examples";
import { Frame } from "./Frame";

export function SignIn() {
  const demoMode = process.env.NEXT_PUBLIC_DEMO_MODE === "true";
  const signInUrl = demoMode
    ? "/dashboard?demo=1"
    : process.env.NEXT_PUBLIC_GITHUB_SIGN_IN_URL || "/api/github/login";
  const example = examples[0];
  return (
    <Frame>
      <div className="rw-entry">
        <section>
          <h1>Pull request<br /><em>review workspace.</em></h1>
          <p className="rw-lead">See where a change delivers on its promise and where it needs a second look, right in GitHub.</p>
          <div className="rw-actions">
            <Button asChild size="lg"><a href={signInUrl}><Github aria-hidden="true" />{demoMode ? "Launch review demo" : "Continue with GitHub"}</a></Button>
            <Link className="rw-link" href="/dashboard?demo=1">Explore demo <ArrowRight size={16} aria-hidden="true" /></Link>
            <Link className="rw-link" href="/projects?demo=1">Projects workspace <ArrowRight size={16} aria-hidden="true" /></Link>
          </div>
        </section>
        <section className="rw-preview" aria-label="Example pull request review">
          <div className="rw-preview-meta"><GitPullRequest size={16} aria-hidden="true" /> campus-portal <span>#42</span></div>
          <h2>{example.title}</h2>
          <Evidence review={example} revision={example.revisions[1]} />
          <Link className="rw-link" href="/reviews/profile-menu">See the reviewed fix <ArrowRight size={14} aria-hidden="true" /></Link>
        </section>
      </div>
    </Frame>
  );
}
