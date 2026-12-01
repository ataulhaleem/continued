// Prerendered at build time; lists the landing page and every content page with an absolute URL.
import { queryCollection } from '@nuxt/content/server'

export default defineEventHandler(async (event) => {
  const site = useRuntimeConfig(event).public.siteUrl as string
  const pages = await queryCollection(event, 'docs').select('path').all()
  const urls = ['/', ...pages.map(p => p.path)].map(path => site.replace(/\/$/, '') + path)
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    urls.map(u => `  <url><loc>${u}</loc></url>`).join('\n') + '\n</urlset>\n'
  setHeader(event, 'content-type', 'application/xml')
  return body
})
