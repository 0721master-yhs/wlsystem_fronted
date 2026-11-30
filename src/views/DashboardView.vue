<script setup>
import { onMounted, ref } from 'vue'
import { healthApi } from '@/api/health'

const online = ref(null)

onMounted(async () => {
  try {
    await healthApi()
    online.value = true
  } catch (e) {
    online.value = false
  }
})

const stats = [
  { label: '在管患者', value: '—', unit: '人', foot: '接入患者档案接口后展示' },
  { label: '本月待随访', value: '—', unit: '人次', foot: '接入随访任务接口后展示' },
  { label: '逾期未随访', value: '—', unit: '人', foot: '按计划日期与完成状态统计' },
  { label: '待处置预警', value: '—', unit: '条', foot: '接入预警接口后展示' }
]

const modules = [
  { name: '健康档案', owner: '雍华松', feat: 'F1-01 ~ F1-05', route: 'patients' },
  { name: '指标记录', owner: '唐鑫', feat: 'F2-01 ~ F2-05', route: 'metrics' },
  { name: '随访计划', owner: '雍华松', feat: 'F3-01 ~ F3-05', route: 'plans' },
  { name: '随访任务', owner: '黄德亮', feat: 'F4-01 ~ F4-05', route: 'tasks' },
  { name: '用药管理', owner: '黄德亮', feat: 'F5-01 ~ F5-05', route: 'medication' },
  { name: '预警干预', owner: '唐鑫', feat: 'F6-01 ~ F6-05', route: 'alerts' },
  { name: '健康教育', owner: '杨涛', feat: 'F7-01 ~ F7-05', route: 'education' }
]
</script>

<template>
  <div class="page-head">
    <div>
      <div class="crumb">首页 / 随访工作台</div>
      <h1>随访工作台</h1>
      <div class="sub">骨架页：确认前后端联调已通，业务数据接入后替换占位内容。</div>
    </div>
    <div class="spacer" />
    <span v-if="online === true" class="tag tag-low"><span class="dot" />后端已连通</span>
    <span v-else-if="online === false" class="tag tag-high"><span class="dot" />后端未连通</span>
  </div>

  <div class="grid g4">
    <div v-for="s in stats" :key="s.label" class="stat">
      <div class="label">{{ s.label }}</div>
      <div class="value">{{ s.value }}<small>{{ s.unit }}</small></div>
      <div class="foot">{{ s.foot }}</div>
    </div>
  </div>

  <div class="card">
    <div class="card-head">
      <h3>模块与负责人</h3>
      <div class="spacer" />
      <span class="hint">页面与交互参照 prototype 原型</span>
    </div>
    <div class="table-wrap">
      <table class="table">
        <thead>
          <tr><th>模块</th><th>覆盖功能</th><th>负责人</th><th>状态</th></tr>
        </thead>
        <tbody>
          <tr v-for="m in modules" :key="m.name">
            <td><b>{{ m.name }}</b></td>
            <td>{{ m.feat }}</td>
            <td>{{ m.owner }}</td>
            <td><span class="tag tag-plain"><span class="dot" />待开发</span></td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>

  <div class="card">
    <div class="card-head"><h3>下一步</h3></div>
    <div class="card-body">
      <div class="callout">
        <span class="badge">开发提示</span>
        1）在 <code>src/router/index.js</code> 注册模块路由；
        2）在 <code>src/views/</code> 下按模块建目录；
        3）接口统一走 <code>src/utils/request.js</code>，返回已是后端 <code>data</code>；
        4）样式只使用 <code>src/styles/ui.css</code> 里的类与 CSS 变量。
      </div>
    </div>
  </div>
</template>
