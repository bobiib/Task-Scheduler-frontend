<script setup lang="ts">
import { computed } from 'vue'

const formattedDate = computed(() => {
  const options: Intl.DateTimeFormatOptions = { 
    weekday: 'long', 
    day: 'numeric', 
    month: 'long', 
    year: 'numeric' 
  }
  return new Intl.DateTimeFormat('de-DE', options).format(new Date())
})
</script>

<template>
  <header class="header">
    <time class="header-date">{{ formattedDate }}</time>
  </header>
</template>

<style scoped>
.header {
  display: flex;
  align-items: center;
  min-height: 54px;
  padding: 0 clamp(18px, 3.5vw, 48px);
  border-bottom: 1px solid var(--border-color);
  background: var(--bg-card);
}
.header-date { font-size: .8rem; color: var(--text-secondary); }
</style>
