import { defineConfig, fontProviders } from 'astro/config';

export default defineConfig({
  site: 'https://prjkt-scalar.github.io',
  image: { domains: ['avatars.githubusercontent.com'] },
  fonts: [
    {
      provider: fontProviders.fontsource(),
      name: 'Host Grotesk',
      cssVariable: '--font-host',
      weights: ['400 700'],
      styles: ['normal'],
      subsets: ['latin'],
    },
  ],
});
