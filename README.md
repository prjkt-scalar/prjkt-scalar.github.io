# prjkt-scalar.github.io

The Project Scalar site, built with [Astro](https://astro.build/).

```
npm install
npm run dev
npm test
```

The device pages, with their downloads, changelogs and notes, and the source changelogs in
`changelogs/source/<codename>.txt` come from
[official_devices](https://github.com/prjkt-scalar/official_devices) at build time. The site
deploys on every push to `main` and every 6 hours. To show a new build right away, run the Deploy
workflow by hand.

The digits in `src/dots.ts` and the animations in `src/screen-off.ts` follow `DotClockView` and
`ElectronBeam` in [android_frameworks_base](https://github.com/prjkt-scalar/android_frameworks_base).
