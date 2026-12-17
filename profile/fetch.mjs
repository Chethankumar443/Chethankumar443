import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const configPath = path.join(__dirname, 'config.json');
const outPath = path.join(__dirname, 'data', 'github.json');

const token = process.env.GITHUB_TOKEN;
if (!token) {
  console.log('No GITHUB_TOKEN found. Skipping GitHub fetch; renderer will use sample data.');
  process.exit(0);
}

const config = JSON.parse(await fs.readFile(configPath, 'utf8'));
const username = config.username;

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

if (!res.ok) {
  throw new Error(`GitHub GraphQL failed: ${res.status} ${await res.text()}`);
}

const json = await res.json();
if (json.errors?.length) {
  throw new Error(`GitHub GraphQL errors: ${JSON.stringify(json.errors)}`);
}

const user = json.data.user;
const cal = user.contributionsCollection.contributionCalendar;
const days = cal.weeks.flatMap((w) => w.contributionDays);

// Compute streaks
let longest = { count: 0, start: '', end: '', startWeek: 0, endWeek: 0 };
let running = { count: 0, start: '', end: '', startWeek: 0, endWeek: 0 };

cal.weeks.forEach((week, wIdx) => {
  for (const day of week.contributionDays) {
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

// Aggregate languages & recent project commits
const langMap = new Map();
let totalStars = 0;
const recentCommits = [];

for (const repo of user.repositories.nodes) {
  totalStars += repo.stargazerCount;
  const commit = repo.defaultBranchRef?.target;
  if (commit && recentCommits.length < 4) {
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

const output = {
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
    current: currentStreak,
    longest: longest.count,
    longestRange: longest.start ? `${longest.start} -> ${longest.end}` : '—',
    longestStartWeek: longest.startWeek,
    longestEndWeek: longest.endWeek
  },
  languages,
  recentCommits,
  calendar: cal.weeks.map((w) => w.contributionDays.map((d) => d.contributionCount))
};

await fs.mkdir(path.dirname(outPath), { recursive: true });
await fs.writeFile(outPath, JSON.stringify(output, null, 2), 'utf8');
console.log(`Saved GitHub data for ${username} to ${path.relative(rootDir, outPath)}`);
