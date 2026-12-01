// Static documentation site. `npm run generate` writes .output/public, which GitHub Pages serves.
// The base URL is the repository name on Pages (https://<user>.github.io/<repo>/); the deploy
// workflow sets NUXT_APP_BASE_URL, and locally it defaults to '/'.
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  modules: ['@nuxt/content'],
  ssr: true,
  devtools: { enabled: false },
  runtimeConfig: {
    public: {
      // Absolute site origin + base path, for canonical links, Open Graph and the sitemap.
      siteUrl: (process.env.NUXT_PUBLIC_SITE_URL || 'https://ataulhaleem.github.io/continued/').replace(/\/?$/, '/')
    }
  },
  app: {
    baseURL: process.env.NUXT_APP_BASE_URL || '/',
    head: {
      htmlAttrs: { lang: 'en' },
      titleTemplate: '%s · Enclave',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'theme-color', content: '#4f6bed' },
        { property: 'og:site_name', content: 'Enclave' },
        { property: 'og:type', content: 'website' },
        { property: 'og:locale', content: 'en_GB' },
        { name: 'twitter:card', content: 'summary_large_image' }
      ],
      link: [{ rel: 'icon', type: 'image/png', href: (process.env.NUXT_APP_BASE_URL || '/') + 'icon.png' }]
    }
  },
  css: ['~/assets/main.css'],
  content: {
    // Node ≥ 22.5 ships sqlite; using it avoids compiling better-sqlite3 on install.
    experimental: { nativeSqlite: true },
    build: {
      markdown: {
        toc: { depth: 3, searchDepth: 3 },
        highlight: {
          theme: { default: 'github-light', dark: 'github-dark' },
          langs: ['json', 'bash', 'shell', 'yaml', 'typescript', 'javascript', 'python', 'markdown', 'html', 'diff']
        }
      }
    }
  },
  nitro: { prerender: { crawlLinks: true, routes: ['/', '/sitemap.xml'] } }
})
