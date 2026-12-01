<script setup lang="ts">
const route = useRoute()
// GitHub Pages serves a prerendered page at /name/ while the content collection knows it as /name:
// normalise the trailing slash so the query, the payload key and the canonical URL agree.
const path = route.path.replace(/\/+$/, '') || '/'
const { data: page } = await useAsyncData(`page:${path}`, () => queryCollection('docs').path(path).first())
if (!page.value) {
  throw createError({ statusCode: 404, statusMessage: 'Page not found', fatal: true })
}
const site = useRuntimeConfig().public.siteUrl as string
const canonical = site.replace(/\/$/, '') + path
useSeoMeta({
  title: page.value.title,
  description: page.value.description,
  ogTitle: `${page.value.title} · Enclave`,
  ogDescription: page.value.description,
  ogUrl: canonical,
  ogImage: site + 'og.png',
  twitterTitle: `${page.value.title} · Enclave`,
  twitterDescription: page.value.description,
  twitterImage: site + 'og.png'
})
useHead({ link: [{ rel: 'canonical', href: canonical }] })
const { data: surround } = await useAsyncData(`surround:${path}`, () => queryCollectionItemSurroundings('docs', path, { fields: ['title', 'description'] }))
</script>

<template>
  <article class="page">
    <ContentRenderer v-if="page" :value="page" class="prose" />
    <nav v-if="surround" class="surround">
      <NuxtLink v-if="surround[0]" :to="surround[0].path" class="prev">← {{ surround[0].title }}</NuxtLink>
      <span v-else />
      <NuxtLink v-if="surround[1]" :to="surround[1].path" class="next">{{ surround[1].title }} →</NuxtLink>
    </nav>
  </article>
</template>
