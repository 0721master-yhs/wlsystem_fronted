import { createRouter, createWebHistory } from 'vue-router'
import { ElMessage } from 'element-plus'
import { getToken, clearToken } from '@/utils/auth'
import { useUserStore } from '@/stores/user'

/** 未开发模块的占位页：负责人交付后替换为真实页面组件 */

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
        path: 'patients',
        name: 'patients',
        component: () => import('@/views/patient/PatientList.vue'),
        meta: { title: '健康档案' }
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
      },
      // ===== 以下为各模块占位路由，meta.roles 用于角色校验 =====
      {
        path: 'metrics',
        name: 'metrics',
        component: () => import('@/views/metric/MetricView.vue'),
        meta: { title: '指标记录' }
      },
      {
        path: 'plans',
        name: 'plans',
        component: () => import('@/views/followup/PlanList.vue'),
        meta: { title: '随访计划' }
      },
      {
        path: 'tasks',
        name: 'tasks',
        component: () => import('@/views/followup/TaskListView.vue'),
        meta: { title: '随访任务' }
      },
      {
        path: 'alerts',
        name: 'alerts',
        component: () => import('@/views/alert/AlertView.vue'),
        meta: { title: '预警干预' }
      },
      {
        path: 'education',
        name: 'education',
        component: () => import('@/views/education/EducationList.vue'),
        meta: { title: '健康教育' }
      },
      // ===== 系统设置（仅管理员） =====
      {
        path: 'admin',
        name: 'admin',
        component: () => import('@/views/admin/UserManage.vue'),
        meta: { title: '用户与角色', roles: ['admin'] }
      },
      {
        path: 'admin/dict',
        name: 'dict',
        component: () => import('@/views/admin/DictManage.vue'),
        meta: { title: '数据字典', roles: ['admin'] }
      },
      {
        path: 'admin/disease',
        name: 'disease',
        component: () => import('@/views/admin/DiseaseManage.vue'),
        meta: { title: '病种维护', roles: ['admin', 'ph'] }
      },
      {
        // 预警规则已合并到「预警干预」页的规则 Tab，这里只保留入口做重定向
        path: 'admin/rule',
        name: 'rule',
        redirect: { path: '/alerts', query: { tab: 'rules' } },
        meta: { title: '预警规则', roles: ['admin'] }
      },
      {
        path: 'admin/audit',
        name: 'audit',
        component: () => import('@/views/admin/AuditLog.vue'),
        meta: { title: '审计日志', roles: ['admin'] }
      }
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

router.beforeEach(async (to) => {
  document.title = to.meta.title ? `${to.meta.title} · 慢病管理与随访平台` : '慢病管理与随访平台'

  if (to.meta.public) return true

  // 1) 无 token：跳登录页，登录后回跳
  if (!getToken()) {
    return { path: '/login', query: { redirect: to.fullPath } }
  }

  // 2) 有 token 但用户信息未加载（刷新页面场景）：先拉取，失败回登录
  const userStore = useUserStore()
  if (!userStore.user) {
    try {
      await userStore.fetchMe()
    } catch (e) {
      clearToken()
      return { path: '/login', query: { redirect: to.fullPath } }
    }
  }

  // 3) 角色校验：meta.roles 为空表示所有登录角色可访问；无权跳回工作台
  const roles = to.meta.roles
  if (Array.isArray(roles) && roles.length > 0 && !roles.includes(userStore.role)) {
    ElMessage.warning('当前角色无权访问该页面，已返回工作台')
    return { path: '/dashboard' }
  }

  return true
})

export default router
