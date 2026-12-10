<script setup>
import { onMounted, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import {
  confirmReminderRecord,
  createReminder,
  followupList,
  pageReminderRecords,
  pageReminders,
  reminderSummary,
  sendReminder,
  updateReminder
} from '@/api/medicationReminder'
import { pageMedications } from '@/api/medication'
import { useUserStore } from '@/stores/user'

const userStore = useUserStore()

/* ---------------- 统计与列表 ---------------- */
const route = useRoute()
const patientIdFilter = ref(route.query.patientId ? Number(route.query.patientId) : null)

const summary = ref({ todayTotal: 0, todayConfirmed: 0, todayUnconfirmed: 0, confirmRate30d: 0 })

async function loadSummary() {
  summary.value = (await reminderSummary()) || summary.value
}

const loading = ref(false)
const total = ref(0)
const list = ref([])
const query = reactive({ keyword: '', status: '', page: 1, size: 10 })

const statusTags = { 启用: 'tag-low', 停用: 'tag-plain' }

async function load() {
  loading.value = true
  try {
    const data = await pageReminders({
      patientId: patientIdFilter.value || undefined,
      keyword: query.keyword || undefined,
      status: query.status || undefined,
      page: query.page,
      size: query.size
    })
    list.value = data.list || []
    total.value = data.total || 0
  } finally {
    loading.value = false
  }
}

function search() {
  query.page = 1
  load()
}

function totalPage() {
  return Math.max(1, Math.ceil(total.value / query.size))
}

function goPage(p) {
  if (p < 1 || p > totalPage()) return
  query.page = p
  load()
}

function clearPatientFilter() {
  patientIdFilter.value = null
  search()
}

/* ---------------- 新建 / 编辑提醒 ---------------- */
const dialogVisible = ref(false)
const saving = ref(false)
const editingId = ref(null)
const form = reactive({
  medicationId: null,
  remindTime: '',
  remindType: '短信+微信',
  receiver: '患者本人',
  receiverName: '',
  receiverPhone: '',
  status: '启用'
})

const medOpts = ref([])
const medLoading = ref(false)

/** 远程搜索用药方案（含患者姓名/档案号/药品） */
async function searchMeds(kw) {
  medLoading.value = true
  try {
    const data = await pageMedications({ keyword: kw || '', size: 20 })
    medOpts.value = data.list || []
  } finally {
    medLoading.value = false
  }
}

function openCreate() {
  editingId.value = null
  Object.assign(form, {
    medicationId: null,
    remindTime: '',
    remindType: '短信+微信',
    receiver: '患者本人',
    receiverName: '',
    receiverPhone: '',
    status: '启用'
  })
  medOpts.value = []
  dialogVisible.value = true
}

function openEdit(row) {
  editingId.value = row.id
  Object.assign(form, {
    medicationId: row.medicationId,
    remindTime: row.remindTime,
    remindType: row.remindType,
    receiver: row.receiver,
    receiverName: row.receiverName || '',
    receiverPhone: row.receiverPhone || '',
    status: row.status
  })
  medOpts.value = [
    {
      id: row.medicationId,
      patientName: row.patientName,
      patientNo: row.patientNo,
      drugName: row.drugName,
      dosage: row.dosage,
      freq: row.freq
    }
  ]
  dialogVisible.value = true
}

async function save() {
  if (!form.medicationId) {
    ElMessage.warning('请选择用药方案')
    return
  }
  if (!form.remindTime) {
    ElMessage.warning('请选择提醒时间')
    return
  }
  if (form.receiver === '授权家属' && !form.receiverName) {
    ElMessage.warning('接收人为授权家属时请填写家属姓名')
    return
  }
  saving.value = true
  try {
    const payload = {
      remindTime: form.remindTime,
      remindType: form.remindType,
      receiver: form.receiver,
      receiverName: form.receiverName || null,
      receiverPhone: form.receiverPhone || null,
      status: form.status
    }
    if (editingId.value) {
      await updateReminder(editingId.value, payload)
      ElMessage.success('已更新提醒设置')
    } else {
      await createReminder({ ...payload, medicationId: form.medicationId })
      ElMessage.success('提醒设置已保存，修改后将向接收人发送确认通知')
    }
    dialogVisible.value = false
    load()
    loadSummary()
  } finally {
    saving.value = false
  }
}

/* ---------------- 模拟发送 / 启停 ---------------- */
const sending = ref(false)

async function doSend(row) {
  sending.value = true
  try {
    const rec = await sendReminder(row.id)
    ElMessage.success(`已向${row.receiver}发送 ${row.remindTime} 的${row.remindType}提醒`)
    loadRecords()
    loadSummary()
    return rec
  } finally {
    sending.value = false
  }
}

async function toggleStatus(row) {
  if (!userStore.hasPerm('medication:edit')) {
    ElMessage.warning('当前角色无停药/换药权限，涉及停药请转家庭医生处理')
    return
  }
  const next = row.status === '启用' ? '停用' : '启用'
  await updateReminder(row.id, { status: next })
  ElMessage.success(`提醒已${next}`)
  load()
}

/* ---------------- 确认记录 ---------------- */
const recLoading = ref(false)
const recTotal = ref(0)
const recList = ref([])
const recQuery = reactive({ keyword: '', confirmStatus: '', page: 1, size: 10 })

const confirmTags = { 未确认: 'tag-mid', 已确认: 'tag-low' }

async function loadRecords() {
  recLoading.value = true
  try {
    const data = await pageReminderRecords({
      patientId: patientIdFilter.value || undefined,
      keyword: recQuery.keyword || undefined,
      confirmStatus: recQuery.confirmStatus || undefined,
      page: recQuery.page,
      size: recQuery.size
    })
    recList.value = data.list || []
    recTotal.value = data.total || 0
  } finally {
    recLoading.value = false
  }
}

function searchRecords() {
  recQuery.page = 1
  loadRecords()
}

function recTotalPage() {
  return Math.max(1, Math.ceil(recTotal.value / recQuery.size))
}

function goRecPage(p) {
  if (p < 1 || p > recTotalPage()) return
  recQuery.page = p
  loadRecords()
}

/* ---------------- 确认收到 ---------------- */
const confirmVisible = ref(false)
const confirming = ref(false)
const confirmForm = reactive({ recordId: null, patientName: '', confirmBy: '患者本人' })

function openConfirm(row) {
  confirmForm.recordId = row.id
  confirmForm.patientName = row.patientName
  confirmForm.confirmBy = '患者本人'
  confirmVisible.value = true
}

async function doConfirm() {
  confirming.value = true
  try {
    await confirmReminderRecord(confirmForm.recordId, { confirmBy: confirmForm.confirmBy })
    ElMessage.success('已记录确认反馈，将计入依从性统计')
    confirmVisible.value = false
    loadRecords()
    loadSummary()
  } finally {
    confirming.value = false
  }
}

/* ---------------- 漏服跟进名单（F5-05） ---------------- */
const followups = ref([])
const followupLoading = ref(false)

async function loadFollowups() {
  followupLoading.value = true
  try {
    followups.value = (await followupList()) || []
  } finally {
    followupLoading.value = false
  }
}

/** 电话核实入口：按患者过滤提醒列表，护士核实后直接调整提醒方式 */
function openFollowupPatient(row) {
  patientIdFilter.value = row.patientId
  search()
  searchRecords()
  ElMessage.info(`已按患者 ${row.patientName} 过滤，电话核实后可编辑或停用提醒`)
}

onMounted(() => {
  loadSummary()
  load()
  loadRecords()
  loadFollowups()
})
</script>

<template>
  <div class="page-head">
    <div>
      <div class="crumb">首页 / 用药管理 / 用药提醒</div>
      <h1>用药提醒设置</h1>
      <div class="sub">
        按患者作息设置提醒时间、方式与接收人（F5-02）；患者或家属确认收到后记录反馈时间，确认记录计入依从性统计。
      </div>
    </div>
    <div class="spacer" />
  </div>

  <div class="grid" style="grid-template-columns: repeat(4, 1fr); margin-bottom: 16px">
    <div class="stat">
      <div class="label">今日提醒</div>
      <div class="value">{{ summary.todayTotal }}<small>条</small></div>
    </div>
    <div class="stat">
      <div class="label">今日已确认</div>
      <div class="value">{{ summary.todayConfirmed }}<small>条</small></div>
    </div>
    <div class="stat">
      <div class="label">今日未确认</div>
      <div class="value">{{ summary.todayUnconfirmed }}<small>条</small></div>
    </div>
    <div class="stat">
      <div class="label">近 30 天确认率</div>
      <div class="value">{{ summary.confirmRate30d }}<small>%</small></div>
      <div class="trend">由确认记录按日统计</div>
    </div>
  </div>

  <div class="card" style="margin-bottom: 16px">
    <div class="filter">
      <div v-if="patientIdFilter" class="f">
        <label>患者筛选</label>
        <span class="tag tag-info"><span class="dot" />已按患者过滤 <a href="javascript:void(0)" style="margin-left:6px" @click="clearPatientFilter">清除</a></span>
      </div>
      <div class="f">
        <label>关键字</label>
        <input v-model="query.keyword" class="input" placeholder="患者 / 档案号 / 药品" @keyup.enter="search" />
      </div>
      <div class="f">
        <label>状态</label>
        <select v-model="query.status" class="select">
          <option value="">全部</option>
          <option>启用</option>
          <option>停用</option>
        </select>
      </div>
      <div class="spacer" />
      <button class="btn" :disabled="loading" @click="search">查询</button>
      <button class="btn btn-primary" @click="openCreate">＋ 新建提醒</button>
    </div>

    <div class="table-wrap">
      <table class="table">
        <thead>
          <tr>
            <th>患者</th><th>用药方案</th><th>提醒时间</th><th>提醒方式</th>
            <th>接收人</th><th>状态</th><th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in list" :key="row.id">
            <td>
              <b>{{ row.patientName }}</b>
              <span style="color:var(--c-text-3);font-size:12px;margin-left:6px">{{ row.patientNo }}</span>
            </td>
            <td>{{ row.drugName }} · {{ row.dosage }} · {{ row.freq }}</td>
            <td class="num">{{ row.remindTime }}</td>
            <td>{{ row.remindType }}</td>
            <td>
              {{ row.receiver }}
              <span v-if="row.receiverName" style="color:var(--c-text-3)">（{{ row.receiverName }}）</span>
            </td>
            <td>
              <span :class="['tag', statusTags[row.status] || 'tag-plain']"><span class="dot" />{{ row.status }}</span>
            </td>
            <td class="actions">
              <a href="javascript:void(0)" @click="openEdit(row)">编辑</a>
              <a href="javascript:void(0)" :style="{ color: sending ? 'var(--c-text-3)' : '' }" @click="doSend(row)">模拟发送</a>
              <a href="javascript:void(0)" @click="toggleStatus(row)">{{ row.status === '启用' ? '停用' : '启用' }}</a>
            </td>
          </tr>
          <tr v-if="!loading && list.length === 0">
            <td colspan="7" style="text-align:center;color:var(--c-text-3);padding:32px 0">暂无提醒设置</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="pager">
      共 {{ total }} 条
      <div class="spacer" />
      <button :disabled="query.page <= 1" @click="goPage(query.page - 1)">上一页</button>
      <span>{{ query.page }} / {{ totalPage() }}</span>
      <button :disabled="query.page >= totalPage()" @click="goPage(query.page + 1)">下一页</button>
    </div>
  </div>

  <div class="card" style="margin-bottom: 16px">
    <div class="card-head">
      <h3>漏服跟进名单（F5-05）</h3>
      <div class="spacer" />
      <span class="hint">最近 3 次提醒全部未确认的患者进入名单，护士电话核实原因并调整提醒方式</span>
    </div>
    <div class="table-wrap">
      <table class="table">
        <thead>
          <tr>
            <th>患者</th><th>连续未确认</th><th>最近一次提醒</th><th>方式</th>
            <th>接收人</th><th>联系电话</th><th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in followups" :key="row.patientId">
            <td>
              <b>{{ row.patientName }}</b>
              <span style="color:var(--c-text-3);font-size:12px;margin-left:6px">{{ row.patientNo }}</span>
            </td>
            <td><span class="tag tag-high"><span class="dot" />{{ row.unconfirmedCount }} 次</span></td>
            <td class="num">{{ row.lastRemindDate }} {{ row.lastRemindTime }}</td>
            <td>{{ row.remindType }}</td>
            <td>
              {{ row.receiver }}
              <span v-if="row.receiverName" style="color:var(--c-text-3)">（{{ row.receiverName }}）</span>
            </td>
            <td class="num">{{ row.receiverPhone || '—' }}</td>
            <td class="actions">
              <a href="javascript:void(0)" @click="openFollowupPatient(row)">电话核实并调整提醒</a>
            </td>
          </tr>
          <tr v-if="!followupLoading && followups.length === 0">
            <td colspan="7" style="text-align:center;color:var(--c-text-3);padding:32px 0">暂无漏服跟进待办</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>

  <div class="card">
    <div class="card-head"><h3>发送与确认记录（近 30 天）</h3></div>
    <div class="filter">
      <div class="f">
        <label>关键字</label>
        <input v-model="recQuery.keyword" class="input" placeholder="患者 / 档案号" @keyup.enter="searchRecords" />
      </div>
      <div class="f">
        <label>确认状态</label>
        <select v-model="recQuery.confirmStatus" class="select">
          <option value="">全部</option>
          <option>未确认</option>
          <option>已确认</option>
        </select>
      </div>
      <div class="spacer" />
      <button class="btn" :disabled="recLoading" @click="searchRecords">查询</button>
    </div>

    <div class="table-wrap">
      <table class="table">
        <thead>
          <tr>
            <th>患者</th><th>提醒日期</th><th>时间</th><th>方式</th><th>接收人</th>
            <th>确认状态</th><th>确认时间</th><th>确认人</th><th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in recList" :key="row.id">
            <td><b>{{ row.patientName }}</b></td>
            <td class="num">{{ row.remindDate }}</td>
            <td class="num">{{ row.remindTime }}</td>
            <td>{{ row.remindType }}</td>
            <td>{{ row.receiver }}</td>
            <td>
              <span :class="['tag', confirmTags[row.confirmStatus] || 'tag-plain']">
                <span class="dot" />{{ row.confirmStatus }}
              </span>
            </td>
            <td class="num">{{ row.confirmTime || '—' }}</td>
            <td>{{ row.confirmBy || '—' }}</td>
            <td class="actions">
              <a
                v-if="row.confirmStatus === '未确认'"
                href="javascript:void(0)"
                @click="openConfirm(row)"
              >确认收到</a>
              <span v-else style="color:var(--c-text-3)">已完成</span>
            </td>
          </tr>
          <tr v-if="!recLoading && recList.length === 0">
            <td colspan="9" style="text-align:center;color:var(--c-text-3);padding:32px 0">
              暂无提醒记录，可在上方「模拟发送」生成当日提醒
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="pager">
      共 {{ recTotal }} 条
      <div class="spacer" />
      <button :disabled="recQuery.page <= 1" @click="goRecPage(recQuery.page - 1)">上一页</button>
      <span>{{ recQuery.page }} / {{ recTotalPage() }}</span>
      <button :disabled="recQuery.page >= recTotalPage()" @click="goRecPage(recQuery.page + 1)">下一页</button>
    </div>
  </div>

  <el-dialog
    v-model="dialogVisible"
    :title="editingId ? '编辑提醒设置' : '新建提醒设置'"
    width="480px"
  >
    <div class="field">
      <label>用药方案<span class="req">*</span></label>
      <el-select
        v-model="form.medicationId"
        filterable
        remote
        :remote-method="searchMeds"
        :loading="medLoading"
        :disabled="!!editingId"
        placeholder="输入患者 / 档案号 / 药品搜索用药方案"
        style="width: 100%"
      >
        <el-option
          v-for="m in medOpts"
          :key="m.id"
          :value="m.id"
          :label="`${m.patientName}（${m.patientNo}）· ${m.drugName} ${m.dosage} ${m.freq}`"
        />
      </el-select>
    </div>
    <div style="display:flex; gap:12px">
      <div class="field" style="flex:1">
        <label>提醒时间<span class="req">*</span></label>
        <el-time-picker
          v-model="form.remindTime"
          value-format="HH:mm:ss"
          format="HH:mm"
          placeholder="如 07:30"
          style="width: 100%"
        />
      </div>
      <div class="field" style="flex:1">
        <label>提醒方式<span class="req">*</span></label>
        <select v-model="form.remindType" class="select">
          <option>短信+微信</option>
          <option>仅短信</option>
          <option>电话外呼</option>
        </select>
      </div>
    </div>
    <div style="display:flex; gap:12px">
      <div class="field" style="flex:1">
        <label>接收人<span class="req">*</span></label>
        <select v-model="form.receiver" class="select">
          <option>患者本人</option>
          <option>授权家属</option>
        </select>
      </div>
      <div class="field" style="flex:1">
        <label>家属姓名<span v-if="form.receiver === '授权家属'" class="req">*</span></label>
        <input
          v-model="form.receiverName"
          class="input"
          maxlength="32"
          :disabled="form.receiver !== '授权家属'"
          placeholder="接收人为授权家属时填写"
        />
      </div>
    </div>
    <div style="display:flex; gap:12px">
      <div class="field" style="flex:1">
        <label>接收手机号</label>
        <input v-model="form.receiverPhone" class="input" maxlength="20" placeholder="选填" />
      </div>
      <div class="field" style="flex:1">
        <label>状态</label>
        <select v-model="form.status" class="select">
          <option>启用</option>
          <option>停用</option>
        </select>
      </div>
    </div>
    <div class="hint">
      同一用药方案同一时间点仅可设置一条提醒；修改后将向接收人发送确认通知，确认记录计入依从性统计。
    </div>
    <template #footer>
      <button class="btn" @click="dialogVisible = false">取消</button>
      <button class="btn btn-primary" :disabled="saving" @click="save">保存提醒</button>
    </template>
  </el-dialog>

  <el-dialog v-model="confirmVisible" title="确认收到提醒" width="400px">
    <div class="hint" style="margin-bottom:12px">
      模拟患者端反馈：确认为 {{ confirmForm.patientName }} 的提醒已送达并知晓服药安排。
    </div>
    <div class="field">
      <label>确认人<span class="req">*</span></label>
      <select v-model="confirmForm.confirmBy" class="select">
        <option>患者本人</option>
        <option>授权家属</option>
      </select>
    </div>
    <template #footer>
      <button class="btn" @click="confirmVisible = false">取消</button>
      <button class="btn btn-primary" :disabled="confirming" @click="doConfirm">确认</button>
    </template>
  </el-dialog>
</template>
