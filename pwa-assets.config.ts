import { defineConfig, minimal2023Preset as preset } from '@vite-pwa/assets-generator/config'

// App icons for the PWA, generated from the chip mark in public/favicon.svg.
// Run `npm run icons` after changing the mark; the PNGs are committed.
const background = '#0b0d10'

export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...preset,
    maskable: { ...preset.maskable, resizeOptions: { background } },
    apple: { ...preset.apple, resizeOptions: { background } },
  },
  images: ['public/favicon.svg'],
})
