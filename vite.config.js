import { defineConfig } from 'vite'
import preact from '@preact/preset-vite'
import { crx } from '@crxjs/vite-plugin'
import manifest from './manifest.json' with { type: 'json' }

// `--mode chromium` builds for Chrome / Yandex / Edge into dist-chromium; anything else is Firefox into dist.
export default defineConfig(({ mode }) => {
  if (mode !== 'chromium') {
    return {
      plugins: [preact(), crx({ manifest, browser: 'firefox' })],
      build: { target: 'esnext', modulePreload: false },
    }
  }
  // Chromium MV3 runs the background as a service worker and doesn't know Firefox's gecko settings.
  const { browser_specific_settings, ...rest } = manifest
  return {
    plugins: [preact(), crx({ manifest: { ...rest, background: { service_worker: 'src/background.js', type: 'module' } }, browser: 'chrome' })],
    build: { target: 'esnext', modulePreload: false, outDir: 'dist-chromium' },
  }
})
