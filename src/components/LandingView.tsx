/**
 * Landing screen allowing users to enter a public GitHub repo URL
 * or launch an instant pre-scanned sample manor with zero network/AI calls.
 */
import { useState, type FormEvent } from 'react';
import { parseGitHubUrl } from '../services/github';
import { AVAILABLE_SAMPLES } from '../services/sample-loader';
import { MAX_FILES_TO_FETCH } from '../utils/constants';
import { Button } from './ui/Button';

interface LandingViewProps {
  isLoading: boolean;
  error: string | null;
  onEnterGitHubRepo: (url: string) => void;
  onSelectSample: (sampleId: string) => void;
}

export function LandingView({
  isLoading,
  error,
  onEnterGitHubRepo,
  onSelectSample,
}: LandingViewProps) {
  const [repoUrl, setRepoUrl] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = parseGitHubUrl(repoUrl);
    if (!parsed) {
      setValidationError(
        'Enter a valid public GitHub URL (e.g., https://github.com/owner/repo) or owner/repo.'
      );
      return;
    }
    setValidationError(null);
    onEnterGitHubRepo(repoUrl);
  };

  const displayedError = validationError ?? error;

  return (
    <main className="min-h-screen bg-bg-deep text-text-primary flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-3xl space-y-10">
        {/* Hero */}
        <header className="text-center space-y-3">
          <p className="text-xs font-mono uppercase tracking-[0.2em] text-accent-warm">
            Kiroween 2026 · Technical Debt Visualizer
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold text-text-primary tracking-wide">
            Haunted Debt Manor
          </h1>
          <p className="text-base text-text-secondary max-w-xl mx-auto leading-relaxed">
            Turn any public GitHub repository&apos;s technical debt into a 2D haunted mansion—clear the fog, banish the ghosts, and light up every room.
          </p>
        </header>

        {/* Public GitHub Repo Form */}
        <section
          aria-labelledby="github-form-heading"
          className="rounded-xl bg-surface-dark border border-border-subtle p-6 shadow-2xl space-y-4"
        >
          <div className="space-y-1">
            <h2
              id="github-form-heading"
              className="font-display text-lg font-semibold text-text-primary"
            >
              Enter a Public GitHub Repository
            </h2>
            <p className="text-xs text-text-secondary">
              Scans up to {MAX_FILES_TO_FETCH} code files using zero-AI static detectors (long files, TODO/FIXME/HACK comments, and missing docs).
            </p>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3" noValidate>
            <label htmlFor="github-repo-input" className="sr-only">
              Public GitHub repository URL
            </label>
            <input
              id="github-repo-input"
              type="url"
              value={repoUrl}
              onChange={(e) => {
                setRepoUrl(e.target.value);
                if (validationError) setValidationError(null);
              }}
              placeholder="https://github.com/owner/repo"
              disabled={isLoading}
              aria-invalid={displayedError ? 'true' : 'false'}
              className="flex-1 rounded-md bg-bg-deep border border-border-subtle px-4 py-2.5 text-sm font-mono text-text-primary placeholder:text-text-muted focus:border-accent-warm focus:outline-none disabled:opacity-60"
            />
            <Button type="submit" variant="primary" disabled={isLoading}>
              {isLoading ? 'Summoning…' : 'Summon the manor'}
            </Button>
          </form>

          {displayedError && (
            <div
              role="alert"
              className="rounded-md bg-surface-light border border-severity-heavy px-4 py-2.5 text-xs text-text-primary"
            >
              {displayedError}
            </div>
          )}
        </section>

        {/* Pre-scanned Sample Repositories */}
        <section aria-labelledby="samples-heading" className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2
              id="samples-heading"
              className="font-display text-lg font-semibold text-text-primary"
            >
              Or Explore a Pre-Scanned Sample
            </h2>
            <span className="text-xs font-mono text-text-muted">
              Instant · Zero external API calls
            </span>
          </div>

          <div className="grid gap-4">
            {AVAILABLE_SAMPLES.map((sample) => (
              <article
                key={sample.id}
                className="rounded-xl bg-surface-dark border border-border-subtle p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-accent-warm/50 transition-colors"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-base font-bold text-accent-warm">
                      {sample.name}
                    </h3>
                    <span className="rounded bg-surface-light px-2 py-0.5 text-xs font-mono text-text-secondary">
                      {sample.roomCount} rooms · {sample.issuesTotal} curses
                    </span>
                  </div>
                  <p className="text-xs text-text-secondary leading-relaxed max-w-xl">
                    {sample.description}
                  </p>
                </div>

                <Button
                  variant="primary"
                  onClick={() => onSelectSample(sample.id)}
                  disabled={isLoading}
                  className="shrink-0"
                >
                  Enter Sample Manor
                </Button>
              </article>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
