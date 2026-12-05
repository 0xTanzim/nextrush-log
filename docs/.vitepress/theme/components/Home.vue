<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { withBase } from 'vitepress';
import InstallCommand from './InstallCommand.vue';
import LogDemo from './LogDemo.vue';

const runtimes = [
  'Node.js',
  'Bun',
  'Deno',
  'Cloudflare',
  'Vercel',
  'Browser',
  'React',
  'Next.js',
];

const features = [
  {
    title: 'One global config',
    body: 'Call configure() once and every logger obeys — levels, redaction, transports, and a one-line kill switch.',
    chip: "configure({ minLevel: 'warn' })",
  },
  {
    title: 'Child loggers',
    body: 'Namespaced, zero-clone derivation that shares immutable config and isolates transports per child.',
    chip: "api.child('db')",
  },
  {
    title: 'Redaction by default',
    body: 'Token-aware key matching catches passwords, tokens, and secrets attached directly to Error objects.',
    chip: 'password: "[REDACTED]"',
  },
  {
    title: 'Async context',
    body: 'Correlation IDs and metadata propagate through promises without leaking across concurrent requests.',
    chip: 'runWithContext({ correlationId })',
  },
  {
    title: 'Real transports',
    body: 'Batch, rate-limit, filter, or forward entries to your own sink. Console output stays built in.',
    chip: 'createBatchTransport(sink)',
  },
  {
    title: 'Every runtime',
    body: 'Zero dependencies, ESM + CJS, bundled types. The same behavior on Node, Bun, Deno, edge, and the browser.',
    chip: 'node · bun · deno · edge',
  },
];

const stats = [
  { value: '2.3M', label: 'simple logs / sec' },
  { value: '2.2M', label: 'redacted logs / sec' },
  { value: '1.5M', label: 'child loggers / sec' },
  { value: '1.3M', label: 'context logs / sec' },
];

const steps = [
  {
    label: '01',
    title: 'Install',
    code: 'npm i @nextrush/log',
  },
  {
    label: '02',
    title: 'Create a logger',
    code: `import { createLogger } from '@nextrush/log';

const log = createLogger('api');
log.info('Server started', { port: 3000 });`,
  },
  {
    label: '03',
    title: 'Configure once',
    code: `import { configure } from '@nextrush/log';

configure({ minLevel: 'info', redact: true });`,
  },
];

const reduced = ref(false);
const videoRef = ref<HTMLVideoElement | null>(null);
const playing = ref(false);

function toggleVideo() {
  const video = videoRef.value;
  if (!video) return;
  if (video.paused) {
    void video.play();
  } else {
    video.pause();
  }
}

onMounted(() => {
  reduced.value = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
});
</script>

<template>
  <main class="home">
    <section class="hero" aria-labelledby="hero-title">
      <div class="hero-copy">
        <a class="eyebrow" :href="withBase('/changelog.html')">
          <span class="dot" aria-hidden="true"></span>
          v1.0.0 · stable public API
        </a>
        <h1 id="hero-title">One logger.<br /><span>Every runtime.</span></h1>
        <p class="lede">
          Structured, production-safe logging for Node, Bun, Deno, edge, and the
          browser. Zero dependencies, one global config, and redaction that
          fails safe.
        </p>

        <InstallCommand />

        <div class="hero-actions">
          <a class="btn btn-primary" :href="withBase('/getting-started.html')"
            >Get started</a
          >
          <a class="btn" href="https://github.com/0xTanzim/nextrush-log"
            >View on GitHub</a
          >
        </div>

        <div class="runtimes" aria-label="Supported runtimes">
          <span v-for="runtime in runtimes" :key="runtime" class="runtime">{{
            runtime
          }}</span>
        </div>
      </div>

      <div class="hero-visual">
        <LogDemo />
      </div>
    </section>

    <section class="record" aria-labelledby="record-title">
      <div class="section-head">
        <div>
          <h2 id="record-title">Real output, not a mockup.</h2>
          <p>
            A real run of the package: pretty development logs, correlation IDs,
            redaction, and line-delimited JSON for production.
          </p>
        </div>
        <a class="section-link" :href="withBase('/examples.html')"
          >More examples →</a
        >
      </div>
      <div class="record-frame">
        <video
          v-if="!reduced"
          ref="videoRef"
          autoplay
          muted
          loop
          playsinline
          preload="metadata"
          :poster="withBase('/demo-poster.png')"
          aria-label="Terminal recording of @nextrush/log printing development and production logs"
          @play="playing = true"
          @pause="playing = false"
        >
          <source :src="withBase('/demo.webm')" type="video/webm" />
          <source :src="withBase('/demo.mp4')" type="video/mp4" />
        </video>
        <button
          v-if="!reduced"
          class="record-toggle"
          type="button"
          @click="toggleVideo"
        >
          {{ playing ? 'Pause' : 'Play' }}
        </button>
        <img
          v-else
          :src="withBase('/demo-poster.png')"
          alt="Terminal output from @nextrush/log showing pretty development logs and production JSON"
        />
      </div>
    </section>

    <section class="section" aria-labelledby="features-title">
      <div class="section-head">
        <div>
          <h2 id="features-title">Small surface. Sharp edges removed.</h2>
          <p>
            Everything a service needs from a logger, with none of the runtime
            surprises: no background listeners, no silent data leaks, no
            dependencies.
          </p>
        </div>
        <a class="section-link" :href="withBase('/api.html')"
          >API reference →</a
        >
      </div>
      <div class="feature-grid">
        <article
          v-for="feature in features"
          :key="feature.title"
          class="feature"
        >
          <h3>{{ feature.title }}</h3>
          <p>{{ feature.body }}</p>
          <code class="chip">{{ feature.chip }}</code>
        </article>
      </div>
    </section>

    <section class="section" aria-labelledby="bench-title">
      <div class="bench-band">
        <div>
          <h2 id="bench-title">
            Logging is on the hot path. It should be fast.
          </h2>
          <p class="section-lede">
            The 0.4.0 rewrite replaced per-key regex scans with a compiled
            matcher and removed allocations from child loggers and
            serialization.
          </p>
          <p class="bench-note">
            Core log path with console output disabled, Node v26.12.1, median of
            5 runs, 250 ms samples. Historical 0.4.0 before/after: up to 229×
            faster redaction.
          </p>
          <a class="section-link" :href="withBase('/benchmarks.html')"
            >Benchmark method →</a
          >
        </div>
        <div class="bench-stats">
          <div v-for="stat in stats" :key="stat.label" class="stat">
            <div class="stat-value">{{ stat.value }}</div>
            <div class="stat-label">{{ stat.label }}</div>
          </div>
        </div>
      </div>
    </section>

    <section class="section" aria-labelledby="start-title">
      <div class="section-head">
        <div>
          <h2 id="start-title">Start in under a minute.</h2>
          <p>
            Install, create a logger, and configure the whole process from one
            place.
          </p>
        </div>
      </div>
      <div class="quick-grid">
        <article v-for="step in steps" :key="step.label" class="step">
          <span class="step-num">{{ step.label }}</span>
          <h3>{{ step.title }}</h3>
          <pre class="code-mini"><code>{{ step.code }}</code></pre>
        </article>
      </div>
    </section>

    <section class="section">
      <div class="cta">
        <div>
          <h2>Ship logs you can trust.</h2>
          <p>
            Stable API, zero dependencies, and safe defaults in every runtime.
          </p>
        </div>
        <div class="hero-actions">
          <a class="btn btn-primary" :href="withBase('/getting-started.html')"
            >Get started</a
          >
          <a class="btn" :href="withBase('/changelog.html')"
            >What changed in 1.0</a
          >
        </div>
      </div>
    </section>
  </main>
</template>
