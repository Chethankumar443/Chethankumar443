import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const configPath = path.join(__dirname, 'config.json');
const outPath = path.join(__dirname, 'data', 'github.json');

const config = JSON.parse(await fs.readFile(configPath, 'utf8'));
const username = config.username;
const token = process.env.GITHUB_TOKEN;

function computeStreaks(weeks) {
  const days = weeks.flat();
  let longest = { count: 0, start: '', end: '', startWeek: 0, endWeek: 0 };
  let running = { count: 0, start: '', end: '', startWeek: 0, endWeek: 0 };

  weeks.forEach((week, wIdx) => {
    for (const day of week) {
      if (day.contributionCount > 0) {
        if (running.count === 0) {
          running.start = day.date;
          running.startWeek = wIdx;
        }
        running.count += 1;
        running.end = day.date;
        running.endWeek = wIdx;
        if (running.count > longest.count) {
          longest = { ...running };
        }
      } else {
        running = { count: 0, start: '', end: '', startWeek: 0, endWeek: 0 };
      }
    }
  });

  let currentStreak = 0;
  for (let i = days.length - 1; i >= 0; i--) {
    if (days[i].contributionCount > 0) currentStreak += 1;
    else if (i === days.length - 1) continue;
    else break;
  }

  return {
    current: currentStreak,
    longest: longest.count,
    longestRange: longest.start ? `${longest.start} -> ${longest.end}` : '—',
    longestStartWeek: longest.startWeek,
    longestEndWeek: longest.endWeek
  };
}

async function fetchViaGraphQL() {
  const query = `
    query($login: String!) {
      user(login: $login) {
        followers { totalCount }
        contributionsCollection {
          totalCommitContributions
          totalPullRequestContributions
          totalIssueContributions
          contributionCalendar {
            totalContributions
            weeks {
              contributionDays {
                date
                contributionCount
              }
            }
          }
        }
        repositories(first: 100, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC, orderBy: { field: PUSHED_AT, direction: DESC }) {
          totalCount
          nodes {
            name
            pushedAt
            stargazerCount
            defaultBranchRef {
              target {
                ... on Commit {
                  abbreviatedOid
                  messageHeadline
                  committedDate
                }
              }
            }
            languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
              edges {
                size
                node {
                  name
                  color
                }
              }
            }
          }
        }
      }
    }
  `;

  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': `${username}-profile-cards`
    },
    body: JSON.stringify({ query, variables: { login: username } })
  });

  if (!res.ok) throw new Error(`GitHub GraphQL failed: ${res.status} ${await res.text()}`);
  const json = await res.json();
  if (json.errors?.length) throw new Error(`GitHub GraphQL errors: ${JSON.stringify(json.errors)}`);

  const user = json.data.user;
  const cal = user.contributionsCollection.contributionCalendar;
  const weeks = cal.weeks.map((w) => w.contributionDays);
  const streaks = computeStreaks(weeks);

  const langMap = new Map();
  let totalStars = 0;
  const recentCommits = [];

  for (const repo of user.repositories.nodes) {
    totalStars += repo.stargazerCount;
    const commit = repo.defaultBranchRef?.target;
    if (commit && repo.name !== username && recentCommits.length < 4) {
      recentCommits.push({
        repo: repo.name,
        hash: commit.abbreviatedOid,
        message: commit.messageHeadline,
        date: commit.committedDate ? commit.committedDate.slice(0, 10) : repo.pushedAt.slice(0, 10)
      });
    }
    for (const edge of repo.languages.edges) {
      const prev = langMap.get(edge.node.name) || { name: edge.node.name, color: edge.node.color || '#52B788', size: 0 };
      prev.size += edge.size;
      langMap.set(edge.node.name, prev);
    }
  }

  const totalBytes = [...langMap.values()].reduce((sum, l) => sum + l.size, 0) || 1;
  const languages = [...langMap.values()]
    .sort((a, b) => b.size - a.size)
    .slice(0, 5)
    .map((l) => ({
      name: l.name,
      color: l.color,
      percent: Math.max(1, Math.round((l.size / totalBytes) * 100))
    }));

  return {
    fetchedAt: new Date().toISOString().slice(0, 10),
    sample: false,
    stats: {
      commits: user.contributionsCollection.totalCommitContributions,
      prs: user.contributionsCollection.totalPullRequestContributions,
      issues: user.contributionsCollection.totalIssueContributions,
      stars: totalStars,
      repos: user.repositories.totalCount,
      followers: user.followers.totalCount
    },
    streak: {
      total: cal.totalContributions,
      ...streaks
    },
    languages,
    recentCommits,
    calendar: weeks.map((w) => w.map((d) => d.contributionCount))
  };
}

const LANG_COLORS = {
  TypeScript: '#3178C6',
  JavaScript: '#F7DF1E',
  HTML: '#E34F26',
  CSS: '#563D7C',
  Python: '#3572A5',
  Shell: '#89E051',
  Java: '#B07219',
  Go: '#00ADD8'
};

async function fetchViaPublicFallback() {
  const headers = { 'User-Agent': `${username}-profile-cards` };

  const [userRes, reposRes, contribRes, prsRes, issuesRes] = await Promise.all([
    fetch(`https://api.github.com/users/${username}`, { headers }),
    fetch(`https://api.github.com/users/${username}/repos?per_page=100&sort=pushed`, { headers }),
    fetch(`https://github.com/users/${username}/contributions`, { headers }),
    fetch(`https://api.github.com/search/issues?q=author:${username}+type:pr`, { headers }),
    fetch(`https://api.github.com/search/issues?q=author:${username}+type:issue`, { headers })
  ]);

  if (!userRes.ok) throw new Error(`GitHub REST failed: ${userRes.status}`);
  const user = await userRes.json();
  const repos = reposRes.ok ? await reposRes.json() : [];
  const contribHtml = contribRes.ok ? await contribRes.text() : '';
  const prsJson = prsRes.ok ? await prsRes.json() : { total_count: 0 };
  const issuesJson = issuesRes.ok ? await issuesRes.json() : { total_count: 0 };

  // Parse total contributions from heading e.g. "248 contributions in the last year"
  const totalMatch = contribHtml.match(/([\d,]+)\s+contributions?\s+in\s+the\s+last\s+year/i);
  const parsedTotal = totalMatch ? Number(totalMatch[1].replaceAll(',', '')) : 0;

  // Map tooltip id -> exact contribution count
  const tooltipCounts = new Map();
  const tipRegex = /<tool-tip[^>]*for="([^"]+)"[^>]*>([^<]+)<\/tool-tip>/g;
  for (const m of contribHtml.matchAll(tipRegex)) {
    const numMatch = m[2].match(/(\d+)\s+contribution/i);
    tooltipCounts.set(m[1], numMatch ? Number(numMatch[1]) : 0);
  }

  // Parse each day cell regardless of attribute order
  const dayMap = new Map();
  const tdRegex = /<td\b[^>]*\bdata-date="(\d{4}-\d{2}-\d{2})"[^>]*>/g;
  const levelFallback = [0, 1, 3, 6, 10];
  for (const m of contribHtml.matchAll(tdRegex)) {
    const tag = m[0];
    const date = m[1];
    const idMatch = tag.match(/\bid="([^"]+)"/);
    const lvlMatch = tag.match(/\bdata-level="(\d)"/);
    const lvl = lvlMatch ? Number(lvlMatch[1]) : 0;
    const count = idMatch && tooltipCounts.has(idMatch[1])
      ? tooltipCounts.get(idMatch[1])
      : levelFallback[lvl] || 0;
    dayMap.set(date, count);
  }

  // Sort chronologically and group into weeks of 7
  const sortedDays = [...dayMap.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, contributionCount]) => ({ date, contributionCount }));

  const weeks = [];
  for (let i = 0; i < sortedDays.length; i += 7) {
    weeks.push(sortedDays.slice(i, i + 7));
  }

  const summedTotal = sortedDays.reduce((s, d) => s + d.contributionCount, 0);
  const totalContributions = parsedTotal || summedTotal;
  const streaks = computeStreaks(weeks);

  // Aggregate languages & stars from public non-fork repos
  const ownRepos = repos.filter((r) => !r.fork);
  let totalStars = 0;
  const langMap = new Map();
  for (const r of ownRepos) {
    totalStars += r.stargazers_count || 0;
  }

  // Fetch languages for top 10 most recently pushed repos and latest commit for top 4
  const recentCommits = [];
  for (const r of ownRepos.slice(0, 10)) {
    try {
      const lRes = await fetch(r.languages_url, { headers });
      if (lRes.ok) {
        const lObj = await lRes.json();
        for (const [name, size] of Object.entries(lObj)) {
          langMap.set(name, (langMap.get(name) || 0) + size);
        }
      }
    } catch {
      // ignore
    }
    if (r.name !== username && recentCommits.length < 4) {
      try {
        const cRes = await fetch(`https://api.github.com/repos/${username}/${r.name}/commits?per_page=1`, { headers });
        if (cRes.ok) {
          const cArr = await cRes.json();
          if (cArr[0]) {
            recentCommits.push({
              repo: r.name,
              hash: cArr[0].sha.slice(0, 7),
              message: (cArr[0].commit.message || '').split('\n')[0].slice(0, 64),
              date: (cArr[0].commit.author?.date || r.pushed_at).slice(0, 10)
            });
          }
        }
      } catch {
        // ignore
      }
    }
  }

  const totalBytes = [...langMap.values()].reduce((s, v) => s + v, 0) || 1;
  const languages = [...langMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, size]) => ({
      name,
      color: LANG_COLORS[name] || '#52B788',
      percent: Math.max(1, Math.round((size / totalBytes) * 100))
    }));

  return {
    fetchedAt: new Date().toISOString().slice(0, 10),
    sample: false,
    stats: {
      commits: totalContributions,
      prs: prsJson.total_count || 0,
      issues: issuesJson.total_count || 0,
      stars: totalStars,
      repos: user.public_repos ?? ownRepos.length,
      followers: user.followers ?? 0
    },
    streak: {
      total: totalContributions,
      ...streaks
    },
    languages,
    recentCommits,
    calendar: weeks.map((w) => w.map((d) => d.contributionCount))
  };
}

let output;
if (token) {
  output = await fetchViaGraphQL();
} else {
  console.log('No GITHUB_TOKEN found; fetching public GitHub profile and contributions...');
  output = await fetchViaPublicFallback();
}

await fs.mkdir(path.dirname(outPath), { recursive: true });
await fs.writeFile(outPath, JSON.stringify(output, null, 2), 'utf8');
console.log(`Saved real GitHub data for ${username} (${output.streak.total} yearly contributions) to ${path.relative(rootDir, outPath)}`);
