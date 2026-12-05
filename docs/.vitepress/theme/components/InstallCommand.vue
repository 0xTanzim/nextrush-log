<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue';

const managers = [
  { id: 'npm', label: 'npm', command: 'npm i @nextrush/log' },
  { id: 'pnpm', label: 'pnpm', command: 'pnpm add @nextrush/log' },
  { id: 'bun', label: 'bun', command: 'bun add @nextrush/log' },
  { id: 'yarn', label: 'yarn', command: 'yarn add @nextrush/log' },
];

const active = ref('npm');
const status = ref('');
const tabs = ref<HTMLButtonElement[]>([]);
let statusTimer: ReturnType<typeof setTimeout> | undefined;

const command = computed(
  () =>
    managers.find((m) => m.id === active.value)?.command ?? managers[0].command,
);

function selectByKeyboard(event: KeyboardEvent) {
  const index = managers.findIndex((m) => m.id === active.value);
  const offset =
    event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
  if (offset === 0) return;
  event.preventDefault();
  const next = (index + offset + managers.length) % managers.length;
  active.value = managers[next].id;
  tabs.value[next]?.focus();
}

async function copyCommand() {
  try {
    await navigator.clipboard.writeText(command.value);
    status.value = 'Copied to clipboard';
  } catch {
    status.value = 'Copy failed — select the command manually';
  }
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => {
    status.value = '';
  }, 2200);
}

onBeforeUnmount(() => clearTimeout(statusTimer));
</script>

<template>
  <div class="install">
    <div class="install-shell">
      <div class="install-tabs" role="radiogroup" aria-label="Package manager">
        <button
          v-for="(manager, index) in managers"
          :key="manager.id"
          ref="tabs"
          class="install-tab"
          type="button"
          role="radio"
          :aria-checked="active === manager.id"
          :tabindex="active === manager.id ? 0 : -1"
          @click="active = manager.id"
          @keydown="selectByKeyboard"
          @focus="active = manager.id"
          :aria-label="`Install with ${manager.label}`"
        >
          {{ manager.label }}
        </button>
      </div>
      <code class="install-cmd"
        ><span class="prompt" aria-hidden="true">$</span>{{ command }}</code
      >
      <button class="install-copy" type="button" @click="copyCommand">
        Copy
      </button>
    </div>
    <p class="install-status" aria-live="polite">{{ status }}</p>
  </div>
</template>
