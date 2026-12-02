<script setup lang="ts">
const site = useRuntimeConfig().public.siteUrl as string
const title = 'Enclave — use AI securely in research: local-first agent with reproducible workflow-harnesses'
const description = 'Enclave runs AI agents on models you control: Ollama on your machine or Blablador on Helmholtz infrastructure. Every change is approval-gated, procedures are written as reproducible workflow-harnesses, exportable to CWL and runnable in a sealed container. VS Code, browser and command line.'
useSeoMeta({
  title: 'Enclave', titleTemplate: '%s — use AI securely in research',
  description, ogTitle: title, ogDescription: description, ogUrl: site, ogImage: site + 'og.png',
  twitterTitle: title, twitterDescription: description, twitterImage: site + 'og.png'
})
useHead({
  link: [{ rel: 'canonical', href: site }],
  script: [{ type: 'application/ld+json', innerHTML: JSON.stringify({
    '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: 'Enclave', alternateName: 'Continued',
    applicationCategory: 'DeveloperApplication', operatingSystem: 'Windows, macOS, Linux',
    description, url: site, license: 'https://opensource.org/licenses/MIT',
    author: { '@type': 'Person', name: 'Ata Ul Haleem', affiliation: { '@type': 'Organization', name: 'Forschungszentrum Jülich' } },
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
    downloadUrl: 'https://marketplace.visualstudio.com/items?itemName=AtaUlHaleem.continued',
    codeRepository: 'https://github.com/ataulhaleem/continued'
  }) }]
})

const hosts = [
  { name: 'VS Code', what: 'Chat, agent and harness canvas over your workspace. Also VSCodium, Cursor and code-server via Open VSX.', href: 'https://marketplace.visualstudio.com/items?itemName=AtaUlHaleem.continued', cta: 'Marketplace' },
  { name: 'Browser', what: 'Firefox sidebar and Chrome side panel. Reads the open tab or PDF; research harnesses for articles.', href: 'https://addons.mozilla.org/firefox/addon/continued/', cta: 'Firefox add-on' },
  { name: 'Command line', what: 'enclave run, repro, conformance, grounding, export. Same engine, same documents, terminal approvals.', href: '/cli', cta: 'CLI guide' }
]
const pillars = [
  { title: 'Your data stays where you say', body: 'Inference on Ollama on your own machine, or on Blablador at Jülich Supercomputing Centre with your Helmholtz AAI token. No telemetry, no developer backend, no third-party account.' },
  { title: 'Nothing changes without a yes', body: 'Every file write, delete and shell command is approval-gated. Destructive commands are blocked outright, paths stay inside the workspace, secrets are masked. The contract is tested under an adversarial model.' },
  { title: 'Procedures, not prompts', body: 'A workflow-harness fixes the steps; a model is consulted only where you place it. Harnesses are JSON you commit and review, export as a playbook or as CWL, and run in a sealed Podman container.' },
  { title: 'Evidence you can check', body: 'Run records keep what each step read beside what the model wrote. A grounding check verifies quotes and numbers; a reproducibility instrument measures stability across runs.' }
]
const sample = `{
  "id": "grounded-summary",
  "steps": [
    { "id": "read",    "type": "tool",
      "pluginId": "read-file",
      "args": { "filePath": "{{input}}" } },
    { "id": "summary", "type": "llm",
      "model": "blablador/alias-large",
      "prompt": "Summarise the document in the run
        context. Quote verbatim, copy numbers,
        say 'not reported' where the text is silent." }
  ],
  "output": "{{steps.summary.output}}"
}`
const cmd = `enclave run grounded-summary --input paper.md \\
  --model blablador/alias-large --check-grounding`
</script>

<template>
  <div class="landing">
    <section class="hero">
      <p class="eyebrow">Local-first AI agent · formerly Continued</p>
      <h1>Use AI in research without handing over your data.</h1>
      <p class="lead">Enclave runs agents and reproducible workflows on models you control, with an approval gate in front of every change. One engine, three hosts: VS Code, your browser, your terminal.</p>
      <div class="ctas">
        <a class="btn primary" href="https://marketplace.visualstudio.com/items?itemName=AtaUlHaleem.continued">Install for VS Code</a>
        <NuxtLink class="btn" to="/getting-started">Get started</NuxtLink>
        <NuxtLink class="btn" to="/workshop">Workshop materials</NuxtLink>
      </div>
      <p class="fine">Free and open source (MIT) · built at Forschungszentrum Jülich · works with <a href="https://helmholtz.cloud/services/?serviceID=d7d5c597-a2f6-4bd1-b71e-4d6499d98570">Blablador</a> and <a href="https://ollama.com">Ollama</a></p>
    </section>

    <section class="grid pillars">
      <article v-for="p in pillars" :key="p.title" class="card">
        <h2>{{ p.title }}</h2>
        <p>{{ p.body }}</p>
      </article>
    </section>

    <section class="hosts">
      <h2>Three hosts, one core</h2>
      <div class="grid">
        <article v-for="h in hosts" :key="h.name" class="card">
          <h3>{{ h.name }}</h3>
          <p>{{ h.what }}</p>
          <a v-if="h.href.startsWith('http')" :href="h.href">{{ h.cta }} →</a>
          <NuxtLink v-else :to="h.href">{{ h.cta }} →</NuxtLink>
        </article>
      </div>
    </section>

    <section class="how">
      <h2>What a harness looks like</h2>
      <div class="two">
        <pre class="code"><code v-text="sample" /></pre>
        <div>
          <p>One deterministic step reads the file. One declared step consults a model, and the file says which. The run record keeps both outputs side by side, so the summary can be checked against the text the model was given, by a person or by <code>enclave grounding</code>.</p>
          <p>Build it on the canvas in VS Code, run it in the browser on an open PDF, or from the terminal:</p>
          <pre class="code small"><code v-text="cmd" /></pre>
          <NuxtLink to="/harnesses">Workflow-harnesses in depth →</NuxtLink>
        </div>
      </div>
    </section>

    <section class="blab">
      <h2>Made for institutional AI services</h2>
      <p>On a shared service such as Blablador the question is not only "which model" but "which model today, for this task". The built-in harness <em>Blablador: which model should I use?</em> lists the models your token can reach, probes each with small mechanically checked tasks, and reports latency, speed and what failed. It sends fixed prompts only, never your workspace.</p>
      <p><NuxtLink to="/workshop">A two-hour workshop</NuxtLink> with slides, six harnesses and exercises walks a research group through it.</p>
    </section>

    <!-- Hidden with the Publications page until the papers are submitted.
    <section class="cite">
      <h2>Research software, documented as such</h2>
      <p>The design, the trust contract, the CWL portability and the reproducibility study are written up in two papers in preparation. Until a DOI exists, cite the repository: <NuxtLink to="/publications">Publications →</NuxtLink></p>
    </section>
    -->
  </div>
</template>
