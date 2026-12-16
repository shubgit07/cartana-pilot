import type { ReactNode } from "react";
import Link from "next/link";
import { GitPullRequest } from "lucide-react";
import { Button } from "@/components/ui/button";
import "./workspace.css";

export function Frame({ children, preview = false, live = false }: { children: ReactNode; preview?: boolean; live?: boolean }) {
  return (
    <div className="review-site">
      <header className="rw-bar">
        <div className="rw-bar-inner">
          <Link className="rw-brand" href="/" aria-label="Cartana home">
            <span className="rw-brand-icon"><GitPullRequest size={19} aria-hidden="true" /></span>Cartana
          </Link>
          {preview && (
            <nav className="rw-actions" aria-label="Workspace">
              <Link href="/dashboard?demo=1">Demo workspace</Link>
              <Link href="/projects?demo=1">Projects workspace</Link>
            </nav>
          )}
          {live && <nav className="rw-actions" aria-label="Workspace">
            <Link href="/dashboard">Dashboard</Link>
            <form method="post" action="/api/github/logout"><Button variant="ghost" size="sm">Sign out</Button></form>
          </nav>}
        </div>
      </header>
      <main className="rw-main" id="main-content" tabIndex={-1}>{children}</main>
    </div>
  );
}
