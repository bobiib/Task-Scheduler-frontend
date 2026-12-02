<script setup lang="ts">
import AppSidebar from './AppSidebar.vue'
</script>

<template>
  <div class="layout-wrapper">
    <AppSidebar />
    <div class="layout-main">
      <main class="layout-content">
        <slot />
      </main>
    </div>
  </div>
</template>

<style scoped>
.layout-wrapper {
  display: flex;
  min-height: 100vh;
}

.layout-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  background-color: var(--bg-main);
}

.layout-content {
  flex: 1;
  padding: clamp(18px, 3.5vw, 48px);
  overflow-y: auto;
}
.layout-wrapper:has([data-overview-background]) {
  --sidebar-background-image: radial-gradient(ellipse at 30% 72%, #dce8e0 0%, transparent 65%);
}

.layout-content:has([data-overview-background]) {
  position: relative;
  isolation: isolate;
}
.layout-content:has([data-overview-background])::before,
.layout-content:has([data-overview-background])::after {
  position: absolute;
  z-index: -1;
  inset: 0;
  pointer-events: none;
  content: "";
}
.layout-content:has([data-overview-background="texture"])::before {
  background: linear-gradient(145deg, #eef3ef, #e6efe9);
  mask-image: radial-gradient(ellipse at 83% 88%, #000 0%, transparent 72%);
}
.layout-content:has([data-overview-background="texture"], [data-overview-background="combined"])::after {
  background: radial-gradient(circle, #79908540 0.65px, transparent 1px) 0 0 / 8px 8px;
  mask-image: radial-gradient(ellipse at 83% 88%, #000 0%, transparent 72%);
}
.layout-content:has([data-overview-background="motion"], [data-overview-background="combined"])::before {
  background:
    radial-gradient(ellipse at 98% 78%, #c9dfd2 0%, transparent 49%),
    radial-gradient(ellipse at 10% 100%, #dce5d0 0%, transparent 52%);
  background-size: 125% 120%;
  animation: background-drift 22s ease-in-out infinite alternate;
}
@keyframes background-drift {
  from { background-position: 0% 20%, 80% 0%; }
  to { background-position: 90% 90%, 5% 80%; }
}
@media (prefers-reduced-motion: reduce) {
  .layout-content:has([data-overview-background="motion"], [data-overview-background="combined"])::before { animation: none; }
}
@media (max-width: 680px) {
  .layout-wrapper { flex-direction: column; }
}
</style>
