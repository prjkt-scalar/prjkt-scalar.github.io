import { getFiles } from './devices.ts';

interface Change {
  part: string;
  isVisible: boolean;
  title: string;
  author: string;
  url: string;
  text: string;
}

export function toChangelog(source: string) {
  const [[heading, ...intro], ...blocks] = source.trim().split(/\r?\n\s*\r?\n/).map((block) => block.split(/\r?\n/));
  const changes: Change[] = [];
  const outro: string[] = [];
  for (const [first, ...lines] of blocks) {
    const [, path, repo] = first.match(/^(\S+) \(\d+\)\s+(https:\/\/github\.com\/[^/]+\/[^/]+)/) ?? [];
    if (!path) {
      outro.push(first, ...lines);
      continue;
    }
    const area = path.replace(/^packages\/(apps|modules)\//, '');
    const commits = lines.map((line) => line.match(/^([0-9a-f]{7,40})\s+((.+) \((.+)\))$/)).filter((match) => match !== null);
    for (const [, sha, text, title, author] of commits) {
      const [, prefix, rest] = title.match(/^([\w.-]+): (.+)/) ?? [];
      // A prefix that many commits share, such as SystemUI, is a part of its own.
      const isPart = prefix === area || commits.filter(([, , other]) => other.startsWith(`${prefix}: `)).length >= 20;
      changes.push({
        ...(isPart ? { part: prefix, title: rest } : { part: area, title }),
        isVisible: path.startsWith('packages/apps/') || prefix === 'SystemUI',
        author,
        url: `${repo}/commit/${sha}`,
        text,
      });
    }
  }
  return {
    name: heading.match(/"(.+)"/)?.[1] ?? heading,
    time: Date.parse(intro.join(' ').match(/\d{1,2} \w+ \d{4}/)?.[0] ?? ''),
    intro: intro.join(' '),
    changes,
    outro: outro.join(' '),
  };
}

// Compares the text, because a rebase gives the same change a new hash.
export function getNew(changes: Change[], older: Change[]) {
  const known = new Set(older.map(({ text }) => text));
  return changes.filter(({ text }) => !known.has(text));
}

export async function getChangelogs() {
  const files = (await getFiles('changelogs/source')).filter(({ name }) => name.endsWith('.txt'));
  const changelogs = await Promise.all(
    files.map(async ({ name: file, download_url: url }) => {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`${url} returned ${response.status}`);
      const changelog = toChangelog(await response.text());
      if (!changelog.time || !changelog.changes.length) throw new Error(`${url} has no date or no commits`);
      return { ...changelog, codename: file.replace('.txt', '') };
    }),
  );
  changelogs.sort((a, b) => b.time - a.time);
  return changelogs.map((changelog, index) => {
    const previous = changelogs[index + 1];
    return { ...changelog, previous: previous?.name, changes: getNew(changelog.changes, previous?.changes ?? []) };
  });
}
