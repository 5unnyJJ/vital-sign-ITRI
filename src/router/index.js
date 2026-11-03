import { createRouter, createWebHashHistory } from 'vue-router'

export const router = createRouter({
  history: createWebHashHistory('/'),
  routes: [
    { path: '/', redirect: '/login' },
    {
      path: '/login',
      component: () => import('../views/LoginView.vue')
    },
    {
      path: '/overview',
      component: () => import('../views/OverviewView.vue')
    },
    {
      path: '/detail/:id',
      component: () => import('../views/DetailView.vue')
    },
    {
      path: '/dashboard',
      component: () => import('../views/DashboardView.vue')
    },
    {
      path: '/stats',
      component: () => import('../views/StatsView.vue')
    },
    // 動作姿態統計已併入生理統計分析；舊書籤導向新頁
    { path: '/posture', redirect: to => ({ path: '/stats', query: to.query }) },
    {
      path: '/hf',
      component: () => import('../views/HfView.vue')
    },
    {
      path: '/hf/:id',
      component: () => import('../views/HfDetailView.vue')
    },
  ]
})
