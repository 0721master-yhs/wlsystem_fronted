<script setup>
import { onMounted, reactive, ref, computed } from 'vue'
import { ElMessage } from 'element-plus'
import {
  exportAccessLogsApi,
  exportAuditLogsApi,
  listAccessLogsApi,
  listAuditLogsApi
} from '@/api/audit'

/**
 * 审计日志（F1-06）
 * 两个页签：操作日志（谁改了什么）与档案调阅日志（谁看了谁的档案）。
 * 导出带导出人水印，且导出动作本身也会记一条审计。
 */

const tab = ref('op')
const loading = ref(false)
const list = ref([])
const total = ref(0)

const modules = ['档案', '字典', '审计', '认证', '权限']
const accessTypes = ['团队内', '跨团队授权', '管理员']

const opQuery = reactive({
  page: 1,
  size: 20,
  username: '',
  module: '',
  success: null,
  range: []
})

const accessQuery = reactive({
  page: 1,
  size: 20,
  userName: '',
  patientId: '',
  accessType: '',
  range: []
})

const currentRange = computed(() => (tab.value === 'op' ? opQuery.range : accessQuery.range))

function buildParams() {
  const isOp = tab.value === 'op'
  const q = isOp ? opQuery : accessQuery
  const params = { page: q.page, size: q.size }
  const [from, to] = q.range || []
  if (from) params.from = from
  if (to) params.to = to
  if (isOp) {
    if (opQuery.username.trim()) params.username = opQuery.username.trim()
    if (opQuery.module) params.module = opQuery.module
    if (opQuery.success !== null && opQuery.success !== '') params.success = opQuery.success
  } else {
    if (accessQuery.userName.trim()) params.userName = accessQuery.userName.trim()
    if (accessQuery.patientId !== '' && accessQuery.patientId !== null) params.patientId = accessQuery.patientId
    if (accessQuery.accessType) params.accessType = accessQuery.accessType
  }
  return params
}

async function load() {
  loading.value = true
  try {
    const data = tab.value === 'op' ? await listAuditLogsApi(buildParams()) : await listAccessLogsApi(buildParams())
    list.value = data?.list || []
    total.value = data?.total || 0
  } catch (e) {
    list.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function search() {
  const q = tab.value === 'op' ? opQuery : accessQuery
  q.page = 1
  load()
}

function reset() {
  if (tab.value === 'op') {
    Object.assign(opQuery, { page: 1, username: '', module: '', success: null, range: [] })
  } else {
    Object.assign(accessQuery, { page: 1, userName: '', patientId: '', accessType: '', range: [] })
  }
  load()
}

function switchTab(name) {
  tab.value = name
  list.value = []
  total.value = 0
  load()
}

function pageChange(p) {
  const q = tab.value === 'op' ? opQuery : accessQuery
  q.page = p
  load()
}

async function exportCsv() {
  try {
    if (tab.value === 'op') {
      await exportAuditLogsApi(buildParams())
    } else {
      await exportAccessLogsApi(buildParams())
    }
    ElMessage.success('已导出，文件首行带导出人水印')
  } catch (e) {
    ElMessage.error('导出失败：可能没有导出权限，或后端未启动')
  }
}

function shortTime(v) {
  return v ? String(v).replace('T', ' ').slice(0, 19) : '-'
}

onMounted(load)
</script>

<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h1>审计日志</h1>
        <p class="hint">按人、时间、操作类型倒查；导出会记录导出人并在文件首行留水印</p>
      </div>
      <div class="spacer"></div>
      <button class="btn" :disabled="loading" @click="load">刷新</button>
      <button class="btn btn-primary" @click="exportCsv">导出 CSV</button>
    </div>

    <div class="tabs">
      <button class="tab" :class="{ active: tab === 'op' }" @click="switchTab('op')">操作日志</button>
      <button class="tab" :class="{ active: tab === 'access' }" @click="switchTab('access')">档案调阅日志</button>
    </div>

    <div class="card">
      <div class="filter">
        <el-date-picker
          v-model="currentRange"
          type="daterange"
          value-format="YYYY-MM-DD"
          range-separator="至"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          style="width: 250px"
        />
        <template v-if="tab === 'op'">
          <input v-model="opQuery.username" class="input" placeholder="操作人账号" style="width: 140px" />
          <select v-model="opQuery.module" class="select" style="width: 120px">
            <option value="">全部模块</option>
            <option v-for="m in modules" :key="m" :value="m">{{ m }}</option>
          </select>
          <select v-model="opQuery.success" class="select" style="width: 110px">
            <option :value="null">全部结果</option>
            <option :value="1">成功</option>
            <option :value="0">失败</option>
          </select>
        </template>
        <template v-else>
          <input v-model="accessQuery.userName" class="input" placeholder="调阅人姓名" style="width: 140px" />
          <input v-model="accessQuery.patientId" class="input" placeholder="患者ID" style="width: 110px" />
          <select v-model="accessQuery.accessType" class="select" style="width: 140px">
            <option value="">全部类型</option>
            <option v-for="t in accessTypes" :key="t" :value="t">{{ t }}</option>
          </select>
        </template>
        <button class="btn btn-primary" @click="search">查询</button>
        <button class="btn" @click="reset">重置</button>
        <div class="spacer"></div>
        <span class="hint">共 {{ total }} 条</span>
      </div>

      <div v-loading="loading">
        <table v-if="tab === 'op'" class="table">
          <thead>
            <tr>
              <th style="width: 156px">时间</th>
              <th style="width: 130px">操作人</th>
              <th style="width: 90px">角色</th>
              <th style="width: 70px">模块</th>
              <th style="width: 120px">操作</th>
              <th>对象</th>
              <th style="width: 70px">结果</th>
              <th style="width: 70px">耗时</th>
              <th style="width: 120px">来源 IP</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in list" :key="r.id">
              <td class="num">{{ shortTime(r.createdAt) }}</td>
              <td>
                <div>{{ r.realName || '—' }}</div>
                <div class="hint">{{ r.username || '—' }}</div>
              </td>
              <td>{{ r.roleCode || '—' }}</td>
              <td>{{ r.module }}</td>
              <td>
                <div>{{ r.action }}</div>
                <div class="hint">{{ r.method }} {{ r.uri }}</div>
              </td>
              <td>
                <span v-if="r.bizId">{{ r.bizType }} #{{ r.bizId }}</span>
                <span v-else class="hint">{{ r.bizType || '—' }}</span>
                <div v-if="r.errorMsg" class="hint err">{{ r.errorMsg }}</div>
              </td>
              <td>
                <span class="tag" :class="r.success ? 'tag-low' : 'tag-high'">{{ r.success ? '成功' : '失败' }}</span>
              </td>
              <td class="num">{{ r.costMs }} ms</td>
              <td class="num">{{ r.ip || '—' }}</td>
            </tr>
          </tbody>
        </table>

        <table v-else class="table">
          <thead>
            <tr>
              <th style="width: 156px">调阅时间</th>
              <th style="width: 90px">患者ID</th>
              <th style="width: 110px">患者</th>
              <th style="width: 110px">调阅人</th>
              <th style="width: 80px">角色</th>
              <th style="width: 90px">团队</th>
              <th style="width: 110px">调阅类型</th>
              <th>用途</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in list" :key="r.id">
              <td class="num">{{ shortTime(r.createdAt) }}</td>
              <td class="num">{{ r.patientId }}</td>
              <td>{{ r.patientName || '—' }}</td>
              <td>{{ r.userName || '—' }}</td>
              <td>{{ r.roleCode || '—' }}</td>
              <td>{{ r.teamName || '—' }}</td>
              <td>
                <span class="tag" :class="r.accessType === '跨团队授权' ? 'tag-mid' : 'tag-plain'">{{ r.accessType }}</span>
              </td>
              <td>{{ r.purpose || '—' }}</td>
            </tr>
          </tbody>
        </table>

        <div v-if="!loading && list.length === 0" class="empty">没有符合条件的记录</div>
      </div>

      <div class="pager">
        <el-pagination
          layout="prev, pager, next, sizes"
          :total="total"
          :page-size="tab === 'op' ? opQuery.size : accessQuery.size"
          :current-page="tab === 'op' ? opQuery.page : accessQuery.page"
          :page-sizes="[20, 50, 100]"
          @current-change="pageChange"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.err {
  color: var(--danger, #d9534f);
}
</style>
