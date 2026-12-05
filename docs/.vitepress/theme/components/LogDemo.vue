<script setup lang="ts">
import { ref } from 'vue';

type Level = 'trace' | 'debug' | 'info' | 'warn' | 'error' | 'fatal';

interface DevLine {
  time: string;
  level: Level;
  ns: string;
  corr?: string;
  message: string;
  data: string;
}

const devLines: DevLine[] = [
  {
    time: '12:37:05',
    level: 'info',
    ns: 'api',
    message: 'Server started',
    data: 'port: 3000',
  },
  {
    time: '12:37:05',
    level: 'debug',
    ns: 'api:db',
    message: 'Connection pool ready',
    data: 'size: 10, idle: 8',
  },
  {
    time: '12:37:06',
    level: 'info',
    ns: 'api',
    corr: 'req_8f2a',
    message: 'GET /users/42',
    data: 'status: 200',
  },
  {
    time: '12:37:06',
    level: 'warn',
    ns: 'api:db',
    corr: 'req_8f2a',
    message: 'Slow query',
    data: 'table: "users", duration: "240ms"',
  },
  {
    time: '12:37:06',
    level: 'error',
    ns: 'api',
    message: 'Payment failed',
    data: 'code: "card_declined"',
  },
  {
    time: '12:37:07',
    level: 'info',
    ns: 'auth',
    message: 'Login',
    data: 'password: "[REDACTED]"',
  },
];

const prodLines = [
  '{"timestamp":"12:37:09.193Z","level":"info","context":"api","message":"Server started","runtime":"node","pid":4021,"data":{"port":3000}}',
  '{"timestamp":"12:37:09.193Z","level":"info","context":"auth","message":"Login","runtime":"node","pid":4021,"data":{"password":"[REDACTED]"}}',
  '{"timestamp":"12:37:09.193Z","level":"warn","context":"api","message":"Slow query","runtime":"node","pid":4021,"data":{"table":"users","duration":"240ms"}}',
  '{"timestamp":"12:37:09.193Z","level":"error","context":"api","message":"Payment failed","runtime":"node","pid":4021,"data":{"code":"card_declined"}}',
];

const modes = [
  { id: 'dev', label: 'Development' },
  { id: 'prod', label: 'Production' },
] as const;

const mode = ref<'dev' | 'prod'>('dev');
const tabs = ref<HTMLButtonElement[]>([]);

function selectMode(next: 'dev' | 'prod') {
  mode.value = next;
}

function onTabKeydown(event: KeyboardEvent) {
  const index = modes.findIndex((m) => m.id === mode.value);
  const offset =
    event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
  if (offset === 0) return;
  event.preventDefault();
  const next = (index + offset + modes.length) % modes.length;
  mode.value = modes[next].id;
  tabs.value[next]?.focus();
}

function highlightJson(json: string): string {
  const escaped = json
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  return escaped.replace(
    /("(?:[^"\\]|\\.)*")(\s*:)?/g,
    (match, value: string, colon?: string) => {
      if (colon) return `<span class="k">${value}</span>${colon}`;
      const cls = value.includes('REDACTED') ? 'redacted' : 's';
      return `<span class="${cls}">${value}</span>`;
    },
  );
}
</script>

<template>
  <div class="logdemo" aria-label="Example log output">
    <div class="logdemo-bar">
      <div class="logdemo-dots" aria-hidden="true">
        <span></span><span></span><span></span>
      </div>
      <span class="logdemo-title"
        >api — {{ mode === 'dev' ? 'development' : 'production' }}</span
      >
    </div>

    <div class="logdemo-tabs" role="tablist" aria-label="Output mode">
      <button
        v-for="(item, index) in modes"
        :key="item.id"
        ref="tabs"
        class="logdemo-tab"
        type="button"
        role="tab"
        :id="`logdemo-tab-${item.id}`"
        :aria-selected="mode === item.id"
        aria-controls="logdemo-panel"
        :tabindex="mode === item.id ? 0 : -1"
        @click="selectMode(item.id)"
        @keydown="onTabKeydown"
      >
        {{ item.label }}
      </button>
    </div>

    <div
      id="logdemo-panel"
      class="logdemo-body"
      role="tabpanel"
      :aria-labelledby="`logdemo-tab-${mode}`"
      aria-live="polite"
    >
      <template v-if="mode === 'dev'">
        <div v-for="(line, index) in devLines" :key="index" class="log-line">
          <span class="log-ts">{{ line.time }}</span>
          <span class="log-level" :class="line.level">{{ line.level }}</span>
          <span class="log-ns">[{{ line.ns }}]</span>
          <span v-if="line.corr" class="log-corr">({{ line.corr }})</span>
          <span class="log-msg">{{ line.message }}</span>
          <span class="log-data">{{ line.data }}</span>
        </div>
      </template>
      <template v-else>
        <div v-for="(line, index) in prodLines" :key="index" class="json-line">
          <span class="json-text" v-html="highlightJson(line)"></span>
        </div>
      </template>
      <div class="log-cursor" aria-hidden="true">▌</div>
    </div>

    <div class="logdemo-foot">
      <span>{{
        mode === 'dev' ? 'pretty · colors' : 'json · line-delimited'
      }}</span>
      <span>redaction: on</span>
      <span>{{ mode === 'dev' ? 'minLevel: trace' : 'minLevel: info' }}</span>
    </div>
  </div>
</template>
