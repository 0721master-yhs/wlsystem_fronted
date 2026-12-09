<script setup>
import { computed, onMounted, ref } from 'vue'
import { message } from '@/utils/message'
import StatCard from '@/components/StatCard.vue'
import EmptyState from '@/components/EmptyState.vue'
import {
  deleteMaterialApi,
  listMaterialsApi,
  materialSummaryApi,
  publishMaterialApi,
  pushMonthCountApi,
  submitMaterialApi
} from '@/api/edu'
import { listDiseasesApi } from '@/api/meta'
import { useUserStore } from '@/stores/user'
import MaterialFormDrawer from './MaterialFormDrawer.vue'
import PushDialog from './PushDialog.vue'
import EffectDialog from './EffectDialog.vue'
import AiGeneratePanel from './AiGeneratePanel.vue'
import PushFeedbackPanel from './PushFeedbackPanel.vue'

const userStore = useUserStore()

const loading = ref(false)
const rows = ref([])
const total = ref(0)
const summary = ref(null)
const diseases = ref([])
const pushCount = ref(null)

const query = ref({
  page: 1,
  size: 10,
  keyword: '',
  diseaseId: null,
  materialType: '',
  publishStatus: ''
})

const typeOptions = ['图文', '音频', '问答']
const statusOptions = ['草稿', '待审核', '已发布']

/**
 * 角色判断（大小写无关）：新建/编辑限护士(nurse)与公卫(ph)；
 * 审核发布限医生(doctor)及以上。mock 与真实后端的角色大小写差异
 * 在此统一转小写，等公共层适配层修正后依然兼容。
 */
const role = computed(() => (userStore.role || '').toLowerCase())
const canEdit = computed(() => ['nurse', 'ph', 'admin'].includes(role.value))
const canReview = computed(() => ['doctor', 'admin'].includes(role.value))

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / query.value.size)))
const pageNumbers = computed(() => {
  const pages = []
  const start = Math.max(1, query.value.page - 2)
  const end = Math.min(totalPages.value, start + 4)
  for (let p = start; p <= end; p += 1) pages.push(p)
  return pages
})

const typeClass = (t) => ({ 图文: 'tag-info' }[t] || 'tag-plain')
const statusClass = (s) => ({
  草稿: 'tag-plain',
  待审核: 'tag-mid',
  已发布: 'tag-low'
}[s] || 'tag-plain')

async function load() {
  loading.value = true
  try {
    const data = await listMaterialsApi({
      page: query.value.page,
      size: query.value.size,
      keyword: query.value.keyword || undefined,
      diseaseId: query.value.diseaseId || undefined,
      materialType: query.value.materialType || undefined,
      publishStatus: query.value.publishStatus || undefined
    })
    rows.value = data.list || []
    total.value = data.total || 0
  } catch (e) {
    rows.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

async function loadSummary() {
  try {
    summary.value = await materialSummaryApi()
  } catch (e) {
    summary.value = null
  }
}

function search() {
  query.value.page = 1
  load()
}

function reset() {
  query.value = { page: 1, size: 10, keyword: '', diseaseId: null, materialType: '', publishStatus: '' }
  load()
}

function goPage(page) {
  if (page < 1 || page > totalPages.value) return
  query.value.page = page
  load()
}

function changeSize(size) {
  query.value.size = size
  query.value.page = 1
  load()
}

// ---------------- 推送（F7-03） ----------------
const pushVisible = ref(false)
const pushRow = ref(null)

// ---------------- 效果评估（F7-05） ----------------
const effectVisible = ref(false)
const effectRow = ref(null)

function openEffect(row) {
  effectRow.value = row
  effectVisible.value = true
}

// ---------------- 新建 / 编辑抽屉 ----------------
const formVisible = ref(false)
const editingRow = ref(null)

function openCreate() {
  editingRow.value = null
  formVisible.value = true
}

function openEdit(row) {
  editingRow.value = row
  formVisible.value = true
}

function onSaved() {
  load()
  loadSummary()
}

// ---------------- 预览 ----------------
const previewVisible = ref(false)
const previewRow = ref(null)

function openPreview(row) {
  previewRow.value = row
  previewVisible.value = true
}

// ---------------- 状态流转 ----------------
async function onSubmit(row) {
  if (!(await message.confirm(`将「${row.title}」提交审核？提交后由医生审核发布。`, '提交审核'))) return
  await submitMaterialApi(row.id)
  message.success('已提交审核')
  load()
  loadSummary()
}

async function onPublish(row) {
  if (!(await message.confirm(`审核「${row.title}」并发布？发布后可推送给适用病种的在管患者。`, '审核发布'))) return
  await publishMaterialApi(row.id)
  message.success('已审核发布')
  load()
  loadSummary()
}

async function onDelete(row) {
  if (!(await message.confirm(`确认删除「${row.title}」？删除后不可恢复。`, '删除资料'))) return
  await deleteMaterialApi(row.id)
  message.success('已删除')
  load()
  loadSummary()
}

function onPush(row) {
  if (row.publishStatus !== '已发布') {
    message.warning('草稿 / 待审核资料不可推送，请先审核发布')
    return
  }
  pushRow.value = row
  pushVisible.value = true
}

function onPushed() {
  loadMonthCount()
}

async function loadMonthCount() {
  try {
    pushCount.value = await pushMonthCountApi()
  } catch (e) {
    pushCount.value = null
  }
}

onMounted(async () => {
  if (!userStore.user) {
    await userStore.fetchMe().catch(() => {})
  }
  listDiseasesApi()
    .then((d) => (diseases.value = d || []))
    .catch(() => (diseases.value = []))
  load()
  loadSummary()
  loadMonthCount()
})
</script>

<template>
  <div class="page-head">
    <div>
      <div class="crumb">首页 / 健康教育</div>
      <h1>健康教育</h1>
      <div class="sub">资料库 + 智能生成 + 按病种推送；未审核内容只进草稿，不对外推送。</div>
    </div>
    <div class="spacer" />
    <button v-if="canEdit" class="btn btn-primary" @click="openCreate">＋ 新建资料</button>
  </div>

  <div class="grid g4">
    <StatCard label="资料总数" :value="summary ? summary.total : '—'" unit="篇"
              :foot="summary ? `图文 ${summary.imageTextCount} · 音频 ${summary.audioCount} · 问答 ${summary.qaCount}` : ''" />
    <StatCard label="本月推送" :value="pushCount === null ? '—' : pushCount" unit="人次" foot="按资料适用病种推送给在管患者" />
    <StatCard label="待审核" :value="summary ? summary.pendingReviewCount : '—'" unit="篇" foot="审核发布由医生及以上操作" />
    <StatCard label="宣教后达标率" value="—" unit="%" foot="列表行「效果」查看推送前后对比" />
  </div>

  <div class="split">
    <div class="card">
      <div class="filter">
      <div class="f">
        <label>标题关键字</label>
        <input v-model="query.keyword" class="input" placeholder="支持模糊搜索" @keyup.enter="search" />
      </div>
      <div class="f">
        <label>病种</label>
        <select v-model="query.diseaseId" class="select">
          <option :value="null">全部</option>
          <option v-for="d in diseases" :key="d.id" :value="d.id">{{ d.diseaseName }}</option>
        </select>
      </div>
      <div class="f">
        <label>资料类型</label>
        <select v-model="query.materialType" class="select">
          <option value="">全部</option>
          <option v-for="t in typeOptions" :key="t" :value="t">{{ t }}</option>
        </select>
      </div>
      <div class="f">
        <label>发布状态</label>
        <select v-model="query.publishStatus" class="select">
          <option value="">全部</option>
          <option v-for="s in statusOptions" :key="s" :value="s">{{ s }}</option>
        </select>
      </div>
      <div class="spacer" />
      <button class="btn" @click="reset">重置</button>
      <button class="btn btn-primary" @click="search">查询</button>
    </div>

    <div class="table-wrap">
      <table class="table">
        <thead>
          <tr>
            <th>标题</th>
            <th>适用病种</th>
            <th>类型</th>
            <th>阅读难度</th>
            <th>发布状态</th>
            <th>创建人</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="loading">
            <td colspan="7" style="text-align: center; padding: 32px; color: var(--c-text-3)">加载中…</td>
          </tr>
          <tr v-else-if="rows.length === 0">
            <td colspan="7">
              <EmptyState type="no-search" description="没有符合条件的资料，换个筛选条件，或新建一篇资料" />
            </td>
          </tr>
          <tr v-for="row in rows" v-else :key="row.id">
            <td><b>{{ row.title }}</b></td>
            <td>{{ row.diseaseName || '—' }}</td>
            <td><span class="tag" :class="typeClass(row.materialType)"><span class="dot" />{{ row.materialType }}</span></td>
            <td>{{ row.readLevel }}</td>
            <td><span class="tag" :class="statusClass(row.publishStatus)"><span class="dot" />{{ row.publishStatus }}</span></td>
            <td>{{ row.creatorName || '—' }}</td>
            <td class="actions">
              <a href="javascript:void(0)" @click="openPreview(row)">预览</a>
              <a v-perm="'edu:push'" href="javascript:void(0)" @click="onPush(row)">推送</a>
              <a v-if="row.publishStatus === '已发布'" href="javascript:void(0)" @click="openEffect(row)">效果</a>
              <a v-if="canEdit && row.publishStatus !== '已发布'" href="javascript:void(0)" @click="openEdit(row)">编辑</a>
              <a v-if="canEdit && row.publishStatus === '草稿'" href="javascript:void(0)" @click="onSubmit(row)">提交审核</a>
              <a v-if="canReview && row.publishStatus === '待审核'" href="javascript:void(0)" @click="onPublish(row)">审核发布</a>
              <a v-if="canEdit && row.publishStatus !== '已发布'" href="javascript:void(0)" @click="onDelete(row)">删除</a>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="pager">
      <span>共 {{ total }} 条</span>
      <div class="spacer" />
      <span class="hint" style="margin-right: 8px">每页</span>
      <select class="select" style="width: 76px; height: 30px" :value="query.size" @change="changeSize(Number($event.target.value))">
        <option :value="10">10</option>
        <option :value="20">20</option>
        <option :value="50">50</option>
      </select>
      <button :disabled="query.page === 1" @click="goPage(query.page - 1)">‹</button>
      <button v-for="p in pageNumbers" :key="p" :class="{ active: p === query.page }" @click="goPage(p)">{{ p }}</button>
      <button :disabled="query.page >= totalPages" @click="goPage(query.page + 1)">›</button>
    </div>
    </div>

    <AiGeneratePanel @pushed="loadMonthCount" />
  </div>

  <MaterialFormDrawer v-model="formVisible" :material="editingRow" @saved="onSaved" />

  <PushDialog v-model="pushVisible" :material="pushRow" @pushed="onPushed" />

  <EffectDialog v-model="effectVisible" :material="effectRow" />

  <PushFeedbackPanel />

  <el-dialog v-model="previewVisible" :title="previewRow?.title" width="640px">
    <div class="preview-meta">
      <span class="tag" :class="typeClass(previewRow?.materialType)"><span class="dot" />{{ previewRow?.materialType }}</span>
      <span>{{ previewRow?.diseaseName }}</span>
      <span>阅读难度：{{ previewRow?.readLevel }}</span>
      <span class="tag" :class="statusClass(previewRow?.publishStatus)"><span class="dot" />{{ previewRow?.publishStatus }}</span>
    </div>
    <div class="preview-content">{{ previewRow?.content || '（暂无内容）' }}</div>
  </el-dialog>
</template>

<style scoped>
.pager .select {
  margin-right: 8px;
}
.preview-meta {
  display: flex;
  align-items: center;
  gap: 12px;
  color: var(--c-text-2);
  font-size: 13px;
  margin-bottom: 12px;
}
.preview-content {
  white-space: pre-wrap;
  line-height: 1.8;
  color: var(--c-text);
  font-size: 14px;
  max-height: 50vh;
  overflow: auto;
}
</style>
