import { createRouter, createWebHistory } from 'vue-router'
import { getToken } from '@/utils/auth'

const routes = [
  {
    path: '/login',
    name: 'login',
    component: () => import('@/views/LoginView.vue'),
    meta: { public: true, title: '登录' }
  },
  {
    path: '/',
    component: () => import('@/layout/AppLayout.vue'),
    redirect: '/dashboard',
    children: [
      {
        path: 'dashboard',
        name: 'dashboard',
        component: () => import('@/views/DashboardView.vue'),
        meta: { title: '随访工作台' }
      },
      {
        path: 'medication',
        name: 'medication',
        component: () => import('@/views/medication/MedicationView.vue'),
        meta: { title: '用药管理' }
      },
      {
        path: 'medication-reminder',
        name: 'medication-reminder',
        component: () => import('@/views/medication/ReminderView.vue'),
        meta: { title: '用药提醒设置' }
      }
      // 各模块页面在此追加，例如：
      // { path: 'patients', name: 'patients', component: () => import('@/views/patient/PatientList.vue') }
    ]
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: () => import('@/views/NotFoundView.vue'),
    meta: { public: true }
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

router.beforeEach((to) => {
  document.title = to.meta.title ? `${to.meta.title} · 慢病管理与随访平台` : '慢病管理与随访平台'
  if (to.meta.public) return true
  if (!getToken()) {
    return { path: '/login', query: { redirect: to.fullPath } }
  }
  return true
})

export default router
