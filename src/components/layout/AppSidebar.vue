<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ApiError, apiClient, sessionTokenKey } from '../../api/client'

interface Account {
  name: string
  email: string
  initials: string
}

const route = useRoute()
const router = useRouter()
const token = ref(sessionStorage.getItem(sessionTokenKey))
const account = ref<Account | null>(null)

onMounted(async () => {
  const currentToken = token.value
  if (!currentToken) return

  try {
    const profile = await apiClient.get<Account>('/auth/me', {
      Authorization: 'Bearer ' + currentToken,
    })
    if (token.value === currentToken) account.value = profile
  } catch (error) {
    if (error instanceof ApiError && error.status === 401 && token.value === currentToken) {
      sessionStorage.removeItem(sessionTokenKey)
      token.value = null
    }
  }
})

function signOut() {
  sessionStorage.removeItem(sessionTokenKey)
  token.value = null
  account.value = null
  void router.push({ name: 'login' })
}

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

    <details class="account" :key="token ?? 'guest'">
      <summary class="account-trigger">
        <span v-if="account" class="account-avatar" aria-hidden="true">{{ account.initials }}</span>
        <svg v-else aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7">
          <circle cx="12" cy="8" r="3.5" /><path d="M5 21v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2" />
        </svg>
        <span class="account-name">{{ account?.name || 'Konto' }}</span>
        <svg class="account-arrow" aria-hidden="true" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.4"><path d="m4 6 4 4 4-4" /></svg>
      </summary>
      <div class="account-panel">
        <template v-if="token">
          <p v-if="account" class="account-email">{{ account.email }}</p>
          <button type="button" @click="signOut">Abmelden</button>
        </template>
        <template v-else>
          <RouterLink :to="{ name: 'login' }">Anmelden</RouterLink>
          <RouterLink :to="{ name: 'register' }">Registrieren</RouterLink>
        </template>
      </div>
    </details>
  </aside>
</template>

<style scoped>
.sidebar {
  width: 214px;
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  position: sticky;
  top: 0;
  height: 100vh;
  padding: 23px 14px;
  background-color: var(--sidebar-bg);
  background-image: var(--sidebar-background-image, none);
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

.account { position: relative; margin-top: auto; }
.account-trigger {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 40px;
  padding: 0 9px;
  border: 1px solid var(--border-color);
  border-radius: 6px;
  background: var(--bg-card);
  font-size: .83rem;
  cursor: pointer;
  list-style: none;
}
.account-trigger::-webkit-details-marker { display: none; }
.account-trigger svg { flex-shrink: 0; }
.account-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.account-arrow { margin-left: auto; }
.account[open] .account-arrow { transform: rotate(180deg); }
.account-avatar {
  flex: none;
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: var(--primary-light);
  color: var(--primary);
  font-size: .65rem;
  font-weight: 650;
}
.account-panel {
  position: absolute;
  z-index: 20;
  inset: auto 0 calc(100% + 6px);
  padding: 4px;
  border: 1px solid var(--border-color);
  border-radius: 8px;
  background: var(--bg-card);
}
.account-panel a, .account-panel button, .account-email {
  display: block;
  width: 100%;
  padding: 9px;
  border-radius: 4px;
  color: var(--text-primary);
  font-size: .82rem;
  text-align: left;
  text-decoration: none;
}
.account-panel a:hover, .account-panel button:hover { background: var(--primary-light); }
.account-email { color: var(--text-secondary); overflow-wrap: anywhere; }

@media (max-width: 680px) {
  .sidebar { position: static; width: 100%; height: auto; padding: 10px 12px; border-right: 0; border-bottom: 1px solid var(--border-color); }
  .sidebar { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, auto); gap: 6px 8px; align-items: center; }
  .sidebar-header { margin-bottom: 0; padding: 0; }
  .nav-section { grid-column: 1 / -1; grid-row: 2; }
  .account { grid-column: 2; grid-row: 1; margin: 0; max-width: 155px; }
  .account-panel { inset: calc(100% + 6px) 0 auto auto; width: 175px; }
  .nav-list { display: flex; flex-wrap: wrap; padding: 3px; }
  .nav-item { min-height: 36px; gap: 5px; }
}
</style>
