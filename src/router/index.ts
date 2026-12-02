import { createRouter, createWebHistory } from 'vue-router'
import OverviewView from '../views/OverviewView.vue'
import TimelineView from '../views/TimelineView.vue'
import AllTasksView from '../views/AllTasksView.vue'
import LabelsView from '../views/LabelsView.vue'
import TeamView from '../views/TeamView.vue'
import AuthView from '../views/AuthView.vue'
import { useAuthStore } from '../stores/authStore'

const router = createRouter({
    history: createWebHistory(import.meta.env.BASE_URL),
    routes: [
        { path: '/login', name: 'login', component: AuthView, meta: { authPage: true } },
        { path: '/register', name: 'register', component: AuthView, meta: { authPage: true } },
        { path: '/', name: 'overview', component: OverviewView },
        { path: '/timeline', name: 'timeline', component: TimelineView },
        { path: '/all-tasks', name: 'all-tasks', component: AllTasksView },
        { path: '/labels', name: 'labels', component: LabelsView },
        { path: '/team', name: 'team', component: TeamView },
    ],
})

router.beforeEach(async (to) => {
    const authStore = useAuthStore()
    const isAuthenticated = await authStore.ensureAuth()

    if (!to.meta.authPage && !isAuthenticated) {
        return {
            name: 'login',
            query: to.fullPath !== '/' ? { redirect: to.fullPath } : undefined,
        }
    }

    if (to.meta.authPage && isAuthenticated) {
        const redirect = to.query.redirect
        if (typeof redirect === 'string' && redirect.startsWith('/') && !redirect.startsWith('//')) {
            return redirect
        }
        return { name: 'overview' }
    }
})

export default router