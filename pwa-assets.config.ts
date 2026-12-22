import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config'

// The source SVG already has a full-bleed background and keeps its mark inside the
// maskable safe zone, so no icon needs the generator's default padding.
export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...minimal2023Preset,
    transparent: { ...minimal2023Preset.transparent, padding: 0 },
    maskable: { ...minimal2023Preset.maskable, padding: 0 },
    apple: { ...minimal2023Preset.apple, padding: 0 },
  },
  images: ['public/favicon.svg'],
})
