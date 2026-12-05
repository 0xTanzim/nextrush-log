import { defineConfig } from 'vitepress';

/** Production site origin (GitHub Pages project site) */
const SITE_ORIGIN = 'https://0xtanzim.github.io';
const SITE_PATH = '/nextrush-log/';

export default defineConfig({
  base: SITE_PATH,

  title: '@nextrush/log',
  description:
    'Universal, zero-dependency logger for Node, edge, serverless, browsers, React, and Next.js',

  head: [
    // Raw `head` entries are NOT auto-prefixed with `base` by VitePress
    // (unlike themeConfig.logo), so this must include SITE_PATH explicitly
    // or it 404s under the /nextrush-log/ base in both dev and prod.
    [
      'link',
      { rel: 'icon', type: 'image/svg+xml', href: `${SITE_PATH}logo.svg` },
    ],
    ['link', { rel: 'preconnect', href: 'https://fonts.googleapis.com' }],
    [
      'link',
      { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
    ],
    ['meta', { name: 'theme-color', content: '#fbfbfd', media: '(prefers-color-scheme: light)' }],
    ['meta', { name: 'theme-color', content: '#08090c', media: '(prefers-color-scheme: dark)' }],
    ['meta', { name: 'robots', content: 'index, follow' }],
    ['meta', { property: 'og:type', content: 'website' }],
    ['meta', { property: 'og:site_name', content: '@nextrush/log' }],
    [
      'meta',
      {
        property: 'og:title',
        content: '@nextrush/log — One logger. Every runtime.',
      },
    ],
    [
      'meta',
      {
        property: 'og:description',
        content:
          'Structured, production-safe logging for Node, Bun, Deno, edge, and the browser. Zero dependencies, one global config, redaction that fails safe.',
      },
    ],
    ['meta', { property: 'og:url', content: `${SITE_ORIGIN}${SITE_PATH}` }],
    [
      'meta',
      { property: 'og:image', content: `${SITE_ORIGIN}${SITE_PATH}og.png` },
    ],
    ['meta', { property: 'og:image:width', content: '1200' }],
    ['meta', { property: 'og:image:height', content: '630' }],
    [
      'meta',
      {
        property: 'og:image:alt',
        content: '@nextrush/log — one logger, every runtime',
      },
    ],
    ['meta', { name: 'twitter:card', content: 'summary_large_image' }],
    [
      'meta',
      {
        name: 'twitter:title',
        content: '@nextrush/log — One logger. Every runtime.',
      },
    ],
    [
      'meta',
      {
        name: 'twitter:description',
        content:
          'Zero-dependency structured logging: global configure, levels, redaction, transports, and async context.',
      },
    ],
    [
      'meta',
      { name: 'twitter:image', content: `${SITE_ORIGIN}${SITE_PATH}og.png` },
    ],
  ],

  lastUpdated: true,

  themeConfig: {
    logo: '/logo.svg',

    nav: [
      { text: 'Guide', link: '/getting-started' },
      { text: 'Benchmarks', link: '/benchmarks' },
      { text: 'Changelog', link: '/changelog' },
      { text: 'API', link: '/api' },
    ],

    sidebar: [
      {
        text: 'Introduction',
        items: [
          { text: 'Getting Started', link: '/getting-started' },
          { text: 'Log Levels', link: '/log-levels' },
          { text: 'Environment Config', link: '/environment' },
          { text: 'Global Configuration', link: '/global-configuration' },
        ],
      },
      {
        text: 'Guide',
        items: [
          { text: 'Child Loggers', link: '/child-loggers' },
          { text: 'Request Tracing', link: '/tracing' },
          { text: 'Async Context', link: '/async-context' },
          { text: 'Custom Transports', link: '/transports' },
          { text: 'Browser & React', link: '/browser-react' },
          { text: 'Testing', link: '/testing' },
          { text: 'Best Practices', link: '/best-practices' },
        ],
      },
      {
        text: 'Reference',
        items: [
          { text: 'API Reference', link: '/api' },
          { text: 'Examples', link: '/examples' },
          { text: 'Architecture', link: '/architecture' },
          { text: 'FAQ', link: '/faq' },
        ],
      },
      {
        text: 'Project',
        items: [
          { text: 'Benchmarks', link: '/benchmarks' },
          { text: 'Migration', link: '/migration' },
          { text: 'Changelog', link: '/changelog' },
        ],
      },
    ],

    socialLinks: [
      { icon: 'github', link: 'https://github.com/0xTanzim/nextrush-log' },
      { icon: 'npm', link: 'https://www.npmjs.com/package/@nextrush/log' },
    ],

    footer: {
      message: 'MIT License · zero runtime dependencies',
      copyright: 'Copyright © 2026 Tanzim Hossain',
    },

    search: {
      provider: 'local',
    },

    editLink: {
      pattern: 'https://github.com/0xTanzim/nextrush-log/edit/main/docs/:path',
      text: 'Edit this page on GitHub',
    },
  },
});
