const REPO = 'prjkt-scalar/official_devices';
const BRANCH = '17';
const token = process.env.GITHUB_TOKEN;
const headers: HeadersInit = token ? { Authorization: `Bearer ${token}` } : {};

export interface Device {
  codename: string;
  name: string;
  maintainer: string;
  github: string;
  user: string;
  avatar: string;
  telegram?: string;
  build?: { version: string; date: string; size: string; patch: string; url: string; filename: string; sha256: string };
  images: { name: string; size: string; url: string }[];
  changes: Section[];
  notes: Section[];
}

interface Section {
  title: string;
  items: string[];
}

interface OtaBuild {
  datetime: number;
  version: string;
  files: { filename: string; size: number; os_patch_level: string; sha256: string; url: string }[];
}

// A failed request stops the build, so the live site keeps its last good device list.
async function getJson(url: string, headers: HeadersInit = {}) {
  const response = await fetch(url, { headers });
  if (!response.ok) throw new Error(`${url} returned ${response.status}`);
  return response.json();
}

export const getFiles = (folder: string): Promise<{ name: string; download_url: string }[]> =>
  getJson(`https://api.github.com/repos/${REPO}/contents/${folder}?ref=${BRANCH}`, headers);

async function getSections(url: string) {
  const response = await fetch(url);
  if (response.status === 404) return [];
  if (!response.ok) throw new Error(`${url} returned ${response.status}`);
  return toSections(await response.text());
}

export function toSections(text: string) {
  const sections: Section[] = [];
  for (const line of text.split(/\r?\n/)) {
    const item = line.match(/^\s*[-*•]\s+(.+)/)?.[1];
    const last = sections.at(-1);
    if (item) {
      if (last) last.items.push(item);
      else sections.push({ title: '', items: [item] });
    } else if (/^\s+\S/.test(line) && last?.items.length) {
      last.items.push(`${last.items.pop()} ${line.trim()}`);
    } else if (/[^\d\s-]|^\d{4}-\d\d-\d\d$/.test(line)) {
      sections.push({ title: line.trim(), items: [] });
    }
  }
  return sections;
}

function toSize(bytes: number) {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(2)} GiB`;
  if (bytes >= 1024 ** 2) return `${Math.round(bytes / 1024 ** 2)} MiB`;
  return `${Math.ceil(bytes / 1024)} KiB`;
}

export function toBuild(builds: OtaBuild[]): Device['build'] {
  if (!builds.length) return undefined;
  const { datetime, version, files } = builds[0];
  return {
    version,
    date: new Date(datetime * 1000).toLocaleDateString('en', { dateStyle: 'long', timeZone: 'UTC' }),
    size: toSize(files[0].size),
    patch: files[0].os_patch_level,
    url: files[0].url,
    filename: files[0].filename,
    sha256: files[0].sha256,
  };
}

// Astro does not follow redirects of images.
async function getAvatar(user: string) {
  const { ok, status, url } = await fetch(`https://github.com/${user}.png?size=460`);
  if (!ok) throw new Error(`The picture of ${user} returned ${status}`);
  return url;
}

let devices: Promise<Device[]> | undefined;

export const getDevices = () => (devices ??= fetchDevices());

async function getImages(build: Device['build']) {
  const [, repo, tag] = build?.url.match(/github\.com\/(.+)\/releases\/download\/([^/]+)/) ?? [];
  if (!tag) return [];
  const { assets } = await getJson(`https://api.github.com/repos/${repo}/releases/tags/${tag}`, headers);
  return (assets as { name: string; size: number; browser_download_url: string }[])
    .filter(({ name }) => name.endsWith('.img'))
    .map(({ name, size, browser_download_url: url }) => ({ name, size: toSize(size), url }));
}

async function fetchDevices(): Promise<Device[]> {
  const files = await getFiles('devices');
  const raw = `https://raw.githubusercontent.com/${REPO}/${BRANCH}`;
  return Promise.all(
    files
      .filter((file) => file.name.endsWith('.json'))
      .map(async ({ name }) => {
        const codename = name.replace('.json', '');
        const [info, builds, changes, notes] = await Promise.all([
          getJson(`${raw}/devices/${name}`),
          getJson(`${raw}/builds/${name}`),
          getSections(`${raw}/changelogs/${codename}.md`),
          getSections(`${raw}/notes/${codename}.md`),
        ]);
        const build = toBuild(builds);
        const user = new URL(info.github).pathname.split('/')[1];
        const [avatar, images] = await Promise.all([getAvatar(user), getImages(build)]);
        return { ...info, user, avatar, codename, build, images, changes, notes };
      }),
  );
}
