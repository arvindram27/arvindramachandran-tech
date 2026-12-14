const latestCommitCache = new Map<string, Promise<string | null>>();

export function getLatestCommitDate(repoUrl: string): Promise<string | null> {
  const cached = latestCommitCache.get(repoUrl);
  if (cached) return cached;

  const request = (async () => {
    try {
      const url = new URL(repoUrl);
      const parts = url.pathname.split("/").filter(Boolean);
      const owner = parts[0];
      const repo = parts[1]?.replace(/\.git$/, "");
      if (!owner || !repo) return null;

      const response = await fetch(
        `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/commits?per_page=1`,
        {
          headers: {
            Accept: "application/vnd.github+json",
            "User-Agent": "arvindramachandran-tech-build",
          },
          signal: AbortSignal.timeout(10000),
        },
      );
      if (!response.ok) return null;

      const commits = (await response.json()) as Array<{
        commit?: {
          committer?: { date?: string };
          author?: { date?: string };
        };
      }>;
      const iso = commits?.[0]?.commit?.committer?.date ?? commits?.[0]?.commit?.author?.date;
      if (!iso) return null;
      const date = new Date(iso);
      if (Number.isNaN(date.getTime())) return null;

      return new Intl.DateTimeFormat("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      }).format(date);
    } catch {
      return null;
    }
  })();

  latestCommitCache.set(repoUrl, request);
  return request;
}
