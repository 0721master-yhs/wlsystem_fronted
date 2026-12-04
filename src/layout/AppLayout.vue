<script setup>
import { computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useUserStore } from '@/stores/user'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()

const menus = [
  {
    group: '临床业务',
    items: [
      { key: 'dashboard', label: '随访工作台', route: '/dashboard' },
      { key: 'patients', label: '健康档案', route: '/patients' },
      { key: 'metrics', label: '指标记录' },
      { key: 'plans', label: '随访计划' },
      { key: 'tasks', label: '随访任务' },
      { key: 'medication', label: '用药管理', route: '/medication' },
      { key: 'alerts', label: '预警干预' },
      { key: 'education', label: '健康教育' }
    ]
  },
  {
    group: '系统设置',
    items: [
      { key: 'admin', label: '用户与角色' },
      { key: 'dict', label: '数据字典' },
      { key: 'rule', label: '预警规则' }
    ]
  }
]

const activeKey = computed(() => {
  const hit = menus.flatMap((g) => g.items).find((i) => i.route && i.route === route.path)
  return hit ? hit.key : route.name
})

function setFont(size) {
  document.documentElement.setAttribute('data-font', size)
  ElMessage.success(`字号已切换为 ${size === 'base' ? '标准' : size === 'lg' ? '大' : '特大'}`)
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
})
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
        <span>⌕</span>
        <input placeholder="搜索患者姓名 / 档案号 / 手机号" />
      </div>
      <el-badge is-dot class="icon-btn"><el-icon><Bell /></el-icon></el-badge>
      <el-badge :value="2" class="icon-btn"><el-icon><Message /></el-icon></el-badge>
      <div class="spec-row" style="gap: 4px">
        <button class="btn btn-sm" @click="setFont('base')">A</button>
        <button class="btn btn-sm" @click="setFont('lg')">A+</button>
        <button class="btn btn-sm" @click="setFont('xl')">A++</button>
      </div>
      <el-dropdown trigger="click" @command="handleCommand">
        <div class="user">
          <span class="avatar">{{ userStore.displayName.slice(0, 1) }}</span>
          {{ userStore.displayName }} · {{ userStore.role || '家庭医生' }}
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
      <div v-for="group in menus" :key="group.group" class="nav-group">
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
