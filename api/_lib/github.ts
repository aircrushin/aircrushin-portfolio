import fs from 'node:fs/promises';
import path from 'node:path';

export interface GitHubEnv {
  GITHUB_TOKEN?: string;
  GITHUB_REPO?: string;
  GITHUB_BRANCH?: string;
  GITHUB_FILE_PATH?: string;
  VERCEL_DEPLOY_HOOK_URL?: string;
}

export interface GitHubConfig {
  token: string;
  repo: string;
  owner: string;
  repoName: string;
  branch: string;
  filePath: string;
  deployHookUrl: string;
  mode: 'github' | 'github-unconfigured';
}

export function getGitHubConfig(env: GitHubEnv = process.env): GitHubConfig {
  const token = typeof env.GITHUB_TOKEN === 'string' ? env.GITHUB_TOKEN.trim() : '';
  const repo = typeof env.GITHUB_REPO === 'string' && env.GITHUB_REPO.trim()
    ? env.GITHUB_REPO.trim()
    : 'aircrushin/aircrushin-portfolio';
  const [owner = 'aircrushin', repoName = 'aircrushin-portfolio'] = repo.split('/');
  const branch = typeof env.GITHUB_BRANCH === 'string' && env.GITHUB_BRANCH.trim()
    ? env.GITHUB_BRANCH.trim()
    : 'main';
  const filePath = typeof env.GITHUB_FILE_PATH === 'string' && env.GITHUB_FILE_PATH.trim()
    ? env.GITHUB_FILE_PATH.trim().replace(/^\/+/, '')
    : 'src/data/projects.json';
  const deployHookUrl = typeof env.VERCEL_DEPLOY_HOOK_URL === 'string'
    ? env.VERCEL_DEPLOY_HOOK_URL.trim()
    : '';

  return {
    token,
    repo: `${owner}/${repoName}`,
    owner,
    repoName,
    branch,
    filePath,
    deployHookUrl,
    mode: token ? 'github' : 'github-unconfigured',
  };
}

function encodeRepoPath(repoPath: string): string {
  return repoPath
    .split('/')
    .filter(Boolean)
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

function githubHeaders(token: string): Record<string, string> {
  return {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'aircrushin-portfolio-admin',
  };
}

export class GitHubApiError extends Error {
  status: number;
  conflict: boolean;

  constructor(message: string, status: number, conflict = false) {
    super(message);
    this.name = 'GitHubApiError';
    this.status = status;
    this.conflict = conflict;
  }
}

export async function fetchProjectsFromGitHub(
  config: GitHubConfig,
  fetchImpl: typeof fetch = fetch
): Promise<{ works: unknown[]; sha: string; htmlUrl?: string }> {
  if (!config.token) {
    throw new GitHubApiError('GITHUB_TOKEN is not configured.', 503);
  }
  const url = `https://api.github.com/repos/${encodeURIComponent(config.owner)}/${encodeURIComponent(config.repoName)}/contents/${encodeRepoPath(config.filePath)}?ref=${encodeURIComponent(config.branch)}`;
  const res = await fetchImpl(url, {
    method: 'GET',
    headers: githubHeaders(config.token),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new GitHubApiError(
      `GitHub read failed (${res.status}): ${extractGitHubMessage(text) || res.statusText}`,
      res.status
    );
  }

  const data = (await res.json()) as {
    sha?: string;
    content?: string;
    encoding?: string;
    html_url?: string;
  };

  if (typeof data.content !== 'string' || typeof data.sha !== 'string') {
    throw new GitHubApiError('Unexpected GitHub contents payload.', 502);
  }

  const decoded = Buffer.from(data.content.replace(/\s+/g, ''), 'base64').toString('utf8');
  const parsed: unknown = JSON.parse(decoded);
  if (!Array.isArray(parsed)) {
    throw new GitHubApiError('GitHub projects.json is not a JSON array.', 502);
  }

  return {
    works: parsed,
    sha: data.sha,
    htmlUrl: data.html_url,
  };
}

export async function saveProjectsToGitHub(
  config: GitHubConfig,
  projects: Record<string, unknown>[],
  clientSha?: string,
  fetchImpl: typeof fetch = fetch
): Promise<{
  commitSha: string;
  commitUrl: string;
  sha: string;
  deployTriggered: boolean;
  savedAt: string;
}> {
  if (!config.token) {
    throw new GitHubApiError('GITHUB_TOKEN is not configured.', 503);
  }

  let targetSha = typeof clientSha === 'string' && clientSha.trim() ? clientSha.trim() : '';
  if (!targetSha) {
    const latest = await fetchProjectsFromGitHub(config, fetchImpl);
    targetSha = latest.sha;
  }

  const formatted = `${JSON.stringify(projects, null, 2)}\n`;
  const url = `https://api.github.com/repos/${encodeURIComponent(config.owner)}/${encodeURIComponent(config.repoName)}/contents/${encodeRepoPath(config.filePath)}`;

  const res = await fetchImpl(url, {
    method: 'PUT',
    headers: {
      ...githubHeaders(config.token),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      message: 'chore(portfolio): update projects curation via admin',
      content: Buffer.from(formatted, 'utf8').toString('base64'),
      sha: targetSha,
      branch: config.branch,
    }),
  });

  if (res.status === 409) {
    throw new GitHubApiError(
      '远端 projects.json 已被其他提交更新，请先拉取最新线上配置后再发布。(409 Conflict)',
      409,
      true
    );
  }

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    const msg = extractGitHubMessage(text) || res.statusText;
    // GitHub sometimes returns 422 when the sha is stale
    if (res.status === 422 && /does not match/i.test(msg)) {
      throw new GitHubApiError(
        '远端 projects.json 版本已变化（SHA 不匹配），请刷新最新配置后再发布。',
        409,
        true
      );
    }
    throw new GitHubApiError(`GitHub write failed (${res.status}): ${msg}`, res.status);
  }

  const data = (await res.json()) as {
    content?: { sha?: string };
    commit?: { sha?: string; html_url?: string };
  };

  const commitSha = data.commit?.sha || '';
  const commitUrl =
    data.commit?.html_url ||
    (commitSha ? `https://github.com/${config.repo}/commit/${commitSha}` : `https://github.com/${config.repo}`);
  const newSha = data.content?.sha || '';

  let deployTriggered = false;
  if (config.deployHookUrl) {
    try {
      const hookRes = await fetchImpl(config.deployHookUrl, { method: 'POST' });
      deployTriggered = hookRes.ok;
    } catch {
      deployTriggered = false;
    }
  }

  return {
    commitSha,
    commitUrl,
    sha: newSha,
    deployTriggered,
    savedAt: new Date().toISOString(),
  };
}

export async function uploadPreviewToGitHub(
  config: GitHubConfig,
  safeFilename: string,
  buffer: Buffer,
  fetchImpl: typeof fetch = fetch
): Promise<{ path: string; filename: string; size: number; commitSha: string; commitUrl: string }> {
  if (!config.token) {
    throw new GitHubApiError('GITHUB_TOKEN is not configured.', 503);
  }

  const targetRepoPath = `public/previews/${safeFilename}`;
  const baseUrl = `https://api.github.com/repos/${encodeURIComponent(config.owner)}/${encodeURIComponent(config.repoName)}/contents/${encodeRepoPath(targetRepoPath)}`;

  let existingSha: string | undefined;
  const checkRes = await fetchImpl(`${baseUrl}?ref=${encodeURIComponent(config.branch)}`, {
    method: 'GET',
    headers: githubHeaders(config.token),
  });
  if (checkRes.ok) {
    const checkData = (await checkRes.json().catch(() => null)) as { sha?: string } | null;
    if (checkData?.sha) existingSha = checkData.sha;
  } else if (checkRes.status !== 404) {
    const text = await checkRes.text().catch(() => '');
    throw new GitHubApiError(
      `GitHub pre-check failed (${checkRes.status}): ${extractGitHubMessage(text) || checkRes.statusText}`,
      checkRes.status
    );
  }

  const putRes = await fetchImpl(baseUrl, {
    method: 'PUT',
    headers: {
      ...githubHeaders(config.token),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      message: `chore(portfolio): upload preview image ${safeFilename}`,
      content: buffer.toString('base64'),
      branch: config.branch,
      ...(existingSha ? { sha: existingSha } : {}),
    }),
  });

  if (!putRes.ok) {
    const text = await putRes.text().catch(() => '');
    throw new GitHubApiError(
      `GitHub image upload failed (${putRes.status}): ${extractGitHubMessage(text) || putRes.statusText}`,
      putRes.status
    );
  }

  const putData = (await putRes.json()) as {
    commit?: { sha?: string; html_url?: string };
  };
  const commitSha = putData.commit?.sha || '';
  const commitUrl =
    putData.commit?.html_url ||
    (commitSha ? `https://github.com/${config.repo}/commit/${commitSha}` : `https://github.com/${config.repo}`);

  return {
    path: `/previews/${safeFilename}`,
    filename: safeFilename,
    size: buffer.length,
    commitSha,
    commitUrl,
  };
}

export async function readBundledProjects(cwd = process.cwd()): Promise<unknown[]> {
  const filePath = path.resolve(cwd, 'src', 'data', 'projects.json');
  const raw = await fs.readFile(filePath, 'utf8');
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) {
    throw new Error('Bundled src/data/projects.json is not an array.');
  }
  return parsed;
}

function extractGitHubMessage(rawText: string): string {
  if (!rawText) return '';
  try {
    const parsed = JSON.parse(rawText) as { message?: unknown };
    if (typeof parsed.message === 'string') return parsed.message;
  } catch {
    // ignore
  }
  return rawText.slice(0, 200);
}
