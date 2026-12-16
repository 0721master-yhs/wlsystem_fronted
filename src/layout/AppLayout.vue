<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useUserStore } from '@/stores/user'
import { taskSummary } from '@/api/followupTask'
import { alertStatisticsApi, pageAlertsApi } from '@/api/alert'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()

const menus = [
  {
    group: '临床业务',
    items: [
      { key: 'dashboard', label: '随访工作台', route: '/dashboard' },
      { key: 'patients', label: '健康档案', route: '/patients' },
      { key: 'metrics', label: '指标记录', route: '/metrics' },
      { key: 'plans', label: '随访计划', route: '/plans' },
      { key: 'tasks', label: '随访任务', route: '/tasks' },
      { key: 'medication', label: '用药管理', route: '/medication' },
      { key: 'medication-reminder', label: '用药提醒', route: '/medication-reminder' },
      { key: 'alerts', label: '预警干预', route: '/alerts' },
      { key: 'education', label: '健康教育', route: '/education' }
    ]
  },
  {
    group: '系统设置',
    items: [
      { key: 'admin', label: '用户与角色', route: '/admin', roles: ['admin'] },
      { key: 'dict', label: '数据字典', route: '/admin/dict', roles: ['admin'] },
      // 病种是公卫维护的基础数据（公卫要建档、配随访规范），所以不是管理员专属
      { key: 'disease', label: '病种维护', route: '/admin/disease', roles: ['admin', 'ph'] },
      { key: 'audit', label: '审计日志', route: '/admin/audit', roles: ['admin'] },
      { key: 'rule', label: '预警规则', route: '/admin/rule', roles: ['admin'] }
    ]
  }
]

// 菜单按角色的可访问范围过滤（路由层 meta.roles 还有二次校验）
const visibleMenus = computed(() =>
  menus
    .map((g) => ({
      ...g,
      items: g.items.filter((i) => !i.roles || i.roles.includes(userStore.role))
    }))
    .filter((g) => g.items.length > 0)
)

const activeKey = computed(() => {
  const items = menus.flatMap((g) => g.items).filter((i) => i.route)
  // 侧边栏「预警规则」实际打开 /alerts?tab=rules，此时高亮「预警规则」而不是「预警干预」
  if (
    route.path === '/alerts' &&
    route.query.tab === 'rules' &&
    visibleMenus.value.some((g) => g.items.some((i) => i.key === 'rule'))
  ) {
    return 'rule'
  }
  return (
    items.find((i) => i.route === route.path)?.key || // 精确匹配优先
    items.find((i) => route.path.startsWith(i.route + '/'))?.key || // 子路径（如 /admin/dict）
    route.name
  )
})

function setFont(size) {
  document.documentElement.setAttribute('data-font', size)
  try {
    localStorage.setItem('med_font', size)
  } catch (e) {
    // 忽略本地存储不可用
  }
  ElMessage.success(`字号已切换为 ${size === 'base' ? '标准' : size === 'lg' ? '大' : '特大'}`)
}

// ---------------- 顶部：搜索与消息提示 ----------------
const searchText = ref('')
const bellVisible = ref(false)
const msgVisible = ref(false)
const notices = ref({ todayDue: 0, overdue: 0, alertPending: 0, pendingReview: 0, latestAlerts: [] })

const reminderTotal = computed(() =>
  notices.value.todayDue + notices.value.overdue + notices.value.alertPending + notices.value.pendingReview
)

async function loadNotices() {
  const [s, a, al] = await Promise.allSettled([
    taskSummary(),
    alertStatisticsApi(),
    pageAlertsApi({ page: 1, size: 4 })
  ])
  const next = { ...notices.value }
  if (s.status === 'fulfilled' && s.value) {
    next.todayDue = Number(s.value.todayDue || 0)
    next.overdue = Number(s.value.overdue || 0)
    next.pendingReview = Number(s.value.pendingReview || 0)
  }
  if (a.status === 'fulfilled' && a.value) {
    next.alertPending = Math.max(Number(a.value.total || 0) - Number(a.value.closed || 0), 0)
  }
  if (al.status === 'fulfilled' && al.value) {
    next.latestAlerts = al.value.list || []
  }
  notices.value = next
}

function goNotice(path) {
  bellVisible.value = false
  msgVisible.value = false
  router.push(path)
}

function doSearch() {
  const kw = searchText.value.trim()
  router.push({ path: '/patients', query: kw ? { keyword: kw } : {} })
}

function alertLevelTag(level) {
  if (level === '紧急') return 'tag-critical'
  if (level === '较重') return 'tag-high'
  return 'tag-mid'
}

function go(item) {
  if (item.route) {
    router.push(item.route)
  } else {
    ElMessage.info(`「${item.label}」页面待开发，可参照 prototype 原型实现`)
  }
}

async function handleCommand(cmd) {
  if (cmd === 'logout') {
    await userStore.logout()
    ElMessage.success('已退出登录')
    router.replace('/login')
  }
}

onMounted(() => {
  if (!userStore.user) {
    userStore.fetchMe().catch(() => {})
  }
  try {
    const saved = localStorage.getItem('med_font')
    if (saved) document.documentElement.setAttribute('data-font', saved)
  } catch (e) {
    // 忽略
  }
  loadNotices()
})

// 切换页面后刷新角标（做完随访/处置预警回来能看到数字变化）
watch(() => route.path, () => loadNotices())
</script>

<template>
  <div class="app">
    <header class="topbar">
      <div class="brand">
        <span class="logo">慢</span>
        慢病管理与随访平台
        <small>· 社区家庭医生</small>
      </div>
      <div class="grow" />
      <div class="search">
        <span style="cursor: pointer" @click="doSearch">⌕</span>
        <input
          v-model="searchText"
          placeholder="搜索患者姓名 / 档案号，回车查询"
          @keyup.enter="doSearch"
        />
      </div>
      <el-popover v-model:visible="bellVisible" placement="bottom-end" :width="300" trigger="click" @show="loadNotices">
        <template #reference>
          <el-badge :is-dot="reminderTotal > 0" class="icon-btn" style="cursor: pointer">
            <el-icon><Bell /></el-icon>
          </el-badge>
        </template>
        <div class="notice-panel">
          <div class="notice-title">
            <span>待办提醒</span>
            <span class="notice-more" @click="goNotice('/tasks')">随访任务</span>
          </div>
          <div class="notice-row" @click="goNotice('/tasks')">
            <span>今日到期随访</span><b>{{ notices.todayDue }} 条</b>
          </div>
          <div class="notice-row" @click="goNotice('/tasks')">
            <span>逾期未随访</span><b>{{ notices.overdue }} 条</b>
          </div>
          <div class="notice-row" @click="goNotice('/alerts')">
            <span>待处置预警</span><b>{{ notices.alertPending }} 条</b>
          </div>
          <div class="notice-row" @click="goNotice('/tasks')">
            <span>待复核随访记录</span><b>{{ notices.pendingReview }} 条</b>
          </div>
          <div v-if="reminderTotal === 0" class="notice-empty">暂无待办提醒</div>
        </div>
      </el-popover>

      <el-popover v-model:visible="msgVisible" placement="bottom-end" :width="320" trigger="click" @show="loadNotices">
        <template #reference>
          <el-badge :value="notices.alertPending" :hidden="notices.alertPending === 0" :max="99" class="icon-btn" style="cursor: pointer">
            <el-icon><Message /></el-icon>
          </el-badge>
        </template>
        <div class="notice-panel">
          <div class="notice-title">
            <span>最新预警消息</span>
            <span class="notice-more" @click="goNotice('/alerts')">查看全部</span>
          </div>
          <div v-if="notices.latestAlerts.length === 0" class="notice-empty">暂无新消息</div>
          <div
            v-for="a in notices.latestAlerts"
            :key="a.id"
            class="notice-row"
            @click="goNotice('/alerts')"
          >
            <span>{{ a.patientName }} · {{ a.alertType }}</span>
            <span class="tag" :class="alertLevelTag(a.level)"><span class="dot" />{{ a.level }}</span>
          </div>
        </div>
      </el-popover>
      <div class="spec-row" style="gap: 4px">
        <button class="btn btn-sm" @click="setFont('base')">A</button>
        <button class="btn btn-sm" @click="setFont('lg')">A+</button>
        <button class="btn btn-sm" @click="setFont('xl')">A++</button>
      </div>
      <el-dropdown trigger="click" @command="handleCommand">
        <div class="user">
          <span class="avatar">{{ userStore.displayName.slice(0, 1) }}</span>
          {{ userStore.displayName }} · {{ userStore.roleName }}
          <el-icon><ArrowDown /></el-icon>
        </div>
        <template #dropdown>
          <el-dropdown-menu>
            <el-dropdown-item disabled>账号：{{ userStore.user?.username || '-' }}</el-dropdown-item>
            <el-dropdown-item divided command="logout">退出登录</el-dropdown-item>
          </el-dropdown-menu>
        </template>
      </el-dropdown>
    </header>

    <aside class="sidebar">
      <div v-for="group in visibleMenus" :key="group.group" class="nav-group">
        <h5>{{ group.group }}</h5>
        <div class="nav">
          <a
            v-for="item in group.items"
            :key="item.key"
            :class="{ active: activeKey === item.key }"
            href="javascript:void(0)"
            @click="go(item)"
          >
            {{ item.label }}
          </a>
        </div>
      </div>
      <div class="nav-note">各模块页面参照原型实现，共用 styles/ui.css</div>
    </aside>

    <main class="content">
      <router-view />
    </main>
  </div>
</template>

<style scoped>
.notice-panel {
  font-size: 13px;
  color: var(--c-text);
}
.notice-title {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-weight: 600;
  margin-bottom: 6px;
}
.notice-more {
  font-size: 12px;
  font-weight: 400;
  color: var(--c-primary);
  cursor: pointer;
}
.notice-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 7px 6px;
  border-radius: 6px;
  cursor: pointer;
}
.notice-row:hover {
  background: var(--c-bg);
}
.notice-empty {
  color: var(--c-text-3);
  font-size: 12.5px;
  padding: 8px 0;
}
</style>
