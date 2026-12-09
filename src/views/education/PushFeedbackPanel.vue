<script setup>
import { computed, onMounted, ref } from 'vue'
import { message } from '@/utils/message'
import StatCard from '@/components/StatCard.vue'
import EmptyState from '@/components/EmptyState.vue'
import {
  favoriteApi,
  favoriteStatsApi,
  listFeedbackApi,
  listUnreadApi,
  readReceiptApi,
  unfavoriteApi
} from '@/api/eduFeedback'

/**
 * 推送记录阅读反馈面板（F7-04）。
 *
 * 独立组件：不修改 F7-03 的页面文件，集成方在推送记录页
 * （如 EducationList.vue）引入一行即可：
 *   import PushFeedbackPanel from './PushFeedbackPanel.vue'
 *   <PushFeedbackPanel />
 *
 * 数据口径：
 *   recordId = 推送记录主键；pushId = 推送批次号（仅作过滤）；
 *   阅读状态 UNREAD/READ；"模拟阅读"为 TC-F7-04 验收辅助入口。
 */

const tab = ref('feedback')
const loading = ref(false)
const rows = ref([])
const stats = ref(null)

const query = ref({ pushId: '', patientId: '' })

const tabs = [
  { key: 'feedback', label: '推送记录反馈' },
  { key: 'unread', label: '未读名单' }
]

const readClass = (s) => (s === 'READ' ? 'tag-low' : 'tag-mid')
const readText = (s) => (s === 'READ' ? '已读' : '未读')

const statTotal = computed(() => (stats.value ? stats.value.total : '—'))
const statFavorited = computed(() => (stats.value ? stats.value.favorited : '—'))
const statRate = computed(() => (stats.value ? `${stats.value.favoritedRate}%` : '—'))

function cleanQuery() {
  const q = {}
  const pushId = Number(query.value.pushId)
  const patientId = Number(query.value.patientId)
  if (pushId > 0) q.pushId = pushId
  if (patientId > 0) q.patientId = patientId
  return q
}

async function load() {
  loading.value = true
  try {
    if (tab.value === 'feedback') {
      const q = cleanQuery()
      const [list, st] = await Promise.all([
        listFeedbackApi(q),
        favoriteStatsApi({ pushId: q.pushId })
      ])
      rows.value = list || []
      stats.value = st || null
    } else {
      rows.value = (await listUnreadApi(cleanQuery())) || []
      stats.value = null
    }
  } catch (e) {
    rows.value = []
    stats.value = null
  } finally {
    loading.value = false
  }
}

function switchTab(key) {
  tab.value = key
  load()
}

function search() {
  load()
}

function reset() {
  query.value = { pushId: '', patientId: '' }
  load()
}

function fmtDuration(sec) {
  if (!sec || sec <= 0) return '—'
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return m > 0 ? `${m} 分 ${s} 秒` : `${s} 秒`
}

/** TC-F7-04 验收辅助：模拟患者阅读 30 秒，产生/验证阅读回执 */
async function onMockRead(row) {
  if (!(await message.confirm(`模拟「${row.patientName || '患者'}」阅读 30 秒？将写入阅读回执。`, '模拟患者阅读'))) return
  const result = await readReceiptApi(row.recordId, { durationSec: 30 })
  message.success(`回执已记录：${result.readStatus === 'READ' ? '已读' : '未读'}，首次阅读时间 ${result.firstReadAt || '—'}`)
  load()
}

async function onToggleFavorite(row) {
  if (row.favorited) {
    await unfavoriteApi(row.recordId)
    message.success('已取消收藏')
  } else {
    await favoriteApi(row.recordId)
    message.success('已收藏')
  }
  load()
}

onMounted(load)
</script>

<template>
  <div class="card">
    <div class="card-head">
      <h3>阅读反馈（F7-04）</h3>
      <div class="spacer" />
      <span class="hint">未读患者在下次随访任务生成时带提醒标记</span>
    </div>
    <div class="card-body">
      <div class="grid g3" v-if="tab === 'feedback'">
        <StatCard label="推送记录" :value="statTotal" unit="条" foot="当前过滤范围内" />
        <StatCard label="已收藏" :value="statFavorited" unit="条" foot="患者主动收藏的推送" />
        <StatCard label="收藏率" :value="statRate" foot="已收藏 ÷ 推送记录数" />
      </div>

      <div class="filter" style="margin-top: 12px">
        <div class="f">
          <label>视图</label>
          <select class="select" :value="tab" @change="switchTab($event.target.value)">
            <option v-for="t in tabs" :key="t.key" :value="t.key">{{ t.label }}</option>
          </select>
        </div>
        <div class="f">
          <label>推送批次号</label>
          <input v-model="query.pushId" class="input" placeholder="pushId，可空" @keyup.enter="search" />
        </div>
        <div class="f">
          <label>患者ID</label>
          <input v-model="query.patientId" class="input" placeholder="patientId，可空" @keyup.enter="search" />
        </div>
        <div class="spacer" />
        <button class="btn" @click="reset">重置</button>
        <button class="btn btn-primary" @click="search">查询</button>
      </div>

      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr v-if="tab === 'feedback'">
              <th>患者</th>
              <th>推送批次</th>
              <th>阅读状态</th>
              <th>阅读时长</th>
              <th>收藏</th>
              <th>代收人</th>
              <th>操作</th>
            </tr>
            <tr v-else>
              <th>患者</th>
              <th>推送批次</th>
              <th>资料</th>
              <th>推送时间</th>
              <th>阅读状态</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="loading">
              <td colspan="7" style="text-align: center; padding: 32px; color: var(--c-text-3)">加载中…</td>
            </tr>
            <tr v-else-if="rows.length === 0">
              <td colspan="7">
                <EmptyState type="no-search"
                            :description="tab === 'feedback' ? '暂无推送记录反馈，先在资料库推送一篇已发布资料' : '没有未读记录，全部患者都已阅读'" />
              </td>
            </tr>
            <template v-else>
              <tr v-for="row in rows" :key="row.recordId">
                <td><b>{{ row.patientName || '—' }}</b></td>
                <td>{{ row.pushId }}</td>
                <template v-if="tab === 'feedback'">
                  <td>
                    <span class="tag" :class="readClass(row.readStatus)"><span class="dot" />{{ readText(row.readStatus) }}</span>
                    <span v-if="row.readStatus === 'READ'" class="hint" style="margin-left: 6px">{{ row.firstReadAt }}</span>
                  </td>
                  <td>{{ fmtDuration(row.readDurationSec) }}</td>
                  <td>
                    <span class="tag" :class="row.favorited ? 'tag-info' : 'tag-plain'"><span class="dot" />{{ row.favorited ? '已收藏' : '未收藏' }}</span>
                  </td>
                  <td>{{ row.receiver || '—' }}</td>
                  <td class="actions">
                    <a v-if="row.readStatus !== 'READ'" href="javascript:void(0)" @click="onMockRead(row)">模拟阅读</a>
                    <a href="javascript:void(0)" @click="onToggleFavorite(row)">{{ row.favorited ? '取消收藏' : '收藏' }}</a>
                  </td>
                </template>
                <template v-else>
                  <td>{{ row.materialTitle || '—' }}</td>
                  <td>{{ row.pushedAt }}</td>
                  <td><span class="tag tag-mid"><span class="dot" />未读</span></td>
                </template>
              </tr>
            </template>
          </tbody>
        </table>
      </div>
      <div class="hint" style="margin-top: 8px">
        recordId 为推送记录主键；"模拟阅读"用于 TC-F7-04 验收（写入 30 秒阅读回执），正式患者端阅读在患者侧页面触发同一接口。
      </div>
    </div>
  </div>
</template>
