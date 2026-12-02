<script setup lang="ts">
import { useRoute } from 'vue-router'

const route = useRoute()

const navItems = [
  { name: 'Übersicht', path: '/', icon: 'dashboard' },
  { name: 'Timeline', path: '/timeline', icon: 'timeline' },
  { name: 'Alle Tasks', path: '/all-tasks', icon: 'tasks' },
  { name: 'Labels', path: '/labels', icon: 'labels' },
  { name: 'Team', path: '/team', icon: 'team' },
]
</script>

<template>
  <aside class="sidebar">
    <div class="sidebar-header">
      <div class="logo-box">
        <svg viewBox="0 0 24 24" width="20" height="20" stroke="white" stroke-width="3" fill="none">
          <polyline points="20 6 9 17 4 12"></polyline>
        </svg>
      </div>
      <div class="brand-info">
        <div class="brand-title">Task Scheduler</div>
      </div>
    </div>

    <div class="nav-section">
      <nav class="nav-list">
        <RouterLink
          v-for="item in navItems"
          :key="item.path"
          :to="item.path"
          class="nav-item"
          :class="{ active: route.path === item.path }"
        >
          <span class="nav-icon">
            <svg v-if="item.icon === 'dashboard'" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="3" y="3" width="7" height="7" rx="1.5"></rect>
              <rect x="14" y="3" width="7" height="7" rx="1.5"></rect>
              <rect x="14" y="14" width="7" height="7" rx="1.5"></rect>
              <rect x="3" y="14" width="7" height="7" rx="1.5"></rect>
            </svg>
            <svg v-else-if="item.icon === 'timeline'" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="3" y="4" width="18" height="18" rx="2"></rect>
              <line x1="3" y1="10" x2="21" y2="10"></line>
            </svg>
            <svg v-else-if="item.icon === 'tasks'" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="9 11 12 14 22 4"></polyline>
              <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path>
            </svg>
            <svg v-else-if="item.icon === 'labels'" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M6 3h12l4 9-4 9H6l-4-9 4-9z"></path>
            </svg>
            <svg v-else-if="item.icon === 'team'" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
              <circle cx="9" cy="7" r="4"></circle>
              <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
              <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
            </svg>
          </span>
          <span class="nav-text">{{ item.name }}</span>
        </RouterLink>
      </nav>
    </div>

  </aside>
</template>

<style scoped>
.sidebar {
  width: 214px;
  flex-shrink: 0;
  position: sticky;
  top: 0;
  height: 100vh;
  padding: 23px 14px;
  background: var(--sidebar-bg);
  border-right: 1px solid var(--border-color);
}
.sidebar-header, .nav-item { display: flex; align-items: center; gap: 10px; }
.sidebar-header { padding: 0 7px; margin-bottom: 30px; }
.logo-box { display: grid; place-items: center; width: 31px; height: 31px; border-radius: 7px; background: var(--primary); }
.brand-title { font-size: .86rem; font-weight: 700; }
.nav-list { display: grid; gap: 3px; }
.nav-item {
  min-height: 41px;
  padding: 0 9px;
  border-radius: 6px;
  color: var(--sidebar-text);
  font-size: .86rem;
  text-decoration: none;
  white-space: nowrap;
}
.nav-icon { display: flex; }
.nav-item:hover { background: #e5ece8; }
.nav-item.active { background: var(--sidebar-active-bg); color: var(--sidebar-text-active); font-weight: 650; }

@media (max-width: 680px) {
  .sidebar { position: static; width: 100%; height: auto; padding: 10px 12px; border-right: 0; border-bottom: 1px solid var(--border-color); }
  .sidebar-header { margin-bottom: 8px; }
  .nav-list { display: flex; overflow-x: auto; padding: 3px; }
  .nav-item { min-height: 36px; gap: 5px; }
}
</style>
