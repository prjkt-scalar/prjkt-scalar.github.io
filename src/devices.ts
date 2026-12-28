const REPO = 'prjkt-scalar/official_devices';
const BRANCH = '17';

export interface Device {
  codename: string;
  name: string;
  maintainer: string;
  github: string;
  user: string;
  avatar: string;
  telegram?: string;
  build?: { date: string; size: string; patch: string; url: string };
}

interface OtaBuild {
  datetime: number;
  files: { size: number; os_patch_level: string; url: string }[];
}

// A failed request stops the build, so the live site keeps its last good device list.
async function getJson(url: string, headers: HeadersInit = {}) {
  const response = await fetch(url, { headers });
  if (!response.ok) throw new Error(`${url} returned ${response.status}`);
  return response.json();
}

/** Takes the contents of builds/<codename>.json, newest build first. */
export function toBuild(builds: OtaBuild[]): Device['build'] {
  if (!builds.length) return undefined;
  const { datetime, files } = builds[0];
  return {
    date: new Date(datetime * 1000).toLocaleDateString('en', { dateStyle: 'long', timeZone: 'UTC' }),
    size: `${(files[0].size / 1024 ** 3).toFixed(2)} GiB`,
    patch: files[0].os_patch_level,
    url: files[0].url,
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

async function fetchDevices(): Promise<Device[]> {
  const token = process.env.GITHUB_TOKEN;
  const files: { name: string }[] = await getJson(
    `https://api.github.com/repos/${REPO}/contents/devices?ref=${BRANCH}`,
    token ? { Authorization: `Bearer ${token}` } : {},
  );
  const raw = `https://raw.githubusercontent.com/${REPO}/${BRANCH}`;
  return Promise.all(
    files
      .filter((file) => file.name.endsWith('.json'))
      .map(async ({ name }) => {
        const [info, builds] = await Promise.all([
          getJson(`${raw}/devices/${name}`),
          getJson(`${raw}/builds/${name}`),
        ]);
        const user = new URL(info.github).pathname.split('/')[1];
        const avatar = await getAvatar(user);
        return { ...info, user, avatar, codename: name.replace('.json', ''), build: toBuild(builds) };
      }),
  );
}
