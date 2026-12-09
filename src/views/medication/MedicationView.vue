<script setup>
import { onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { createMedication, pageMedications, patientOptions, updateMedication } from '@/api/medication'

const router = useRouter()

/* ---------------- 列表查询 ---------------- */
const loading = ref(false)
const total = ref(0)
const list = ref([])
const query = reactive({ keyword: '', adherence: '', page: 1, size: 10 })

const adherenceTags = {
  规律: 'tag-low',
  间断: 'tag-mid',
  不服药: 'tag-high'
}

async function load() {
  loading.value = true
  try {
    const data = await pageMedications({
      keyword: query.keyword || undefined,
      adherence: query.adherence || undefined,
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

/* ---------------- 登记用药 ---------------- */
const dialogVisible = ref(false)
const saving = ref(false)
const editingId = ref(null)
const form = reactive({
  patientId: null,
  drugName: '',
  dosage: '',
  freq: '',
  startDate: '',
  endDate: '',
  adherenceLevel: ''
})

const patientOpts = ref([])
const patientLoading = ref(false)

async function searchPatients(kw) {
  patientLoading.value = true
  try {
    patientOpts.value = (await patientOptions(kw || '')) || []
  } finally {
    patientLoading.value = false
  }
}

function openCreate() {
  editingId.value = null
  Object.assign(form, { patientId: null, drugName: '', dosage: '', freq: '', startDate: '', endDate: '', adherenceLevel: '' })
  patientOpts.value = []
  dialogVisible.value = true
}

function openEdit(row) {
  editingId.value = row.id
  Object.assign(form, {
    patientId: row.patientId,
    drugName: row.drugName,
    dosage: row.dosage,
    freq: row.freq,
    startDate: row.startDate,
    endDate: row.endDate || '',
    adherenceLevel: row.adherenceLevel || ''
  })
  patientOpts.value = [
    { id: row.patientId, patientNo: row.patientNo, name: row.patientName, riskLevel: row.riskLevel }
  ]
  dialogVisible.value = true
}

async function save() {
  if (!editingId.value && !form.patientId) {
    ElMessage.warning('请选择患者')
    return
  }
  if (!form.drugName || !form.dosage || !form.freq || !form.startDate) {
    ElMessage.warning('请填写药品、剂量、频次与开始日期')
    return
  }
  if (form.endDate && form.endDate < form.startDate) {
    ElMessage.warning('结束日期不能早于开始日期')
    return
  }
  saving.value = true
  try {
    const payload = {
      drugName: form.drugName,
      dosage: form.dosage,
      freq: form.freq,
      startDate: form.startDate,
      endDate: form.endDate || null,
      adherenceLevel: form.adherenceLevel || null
    }
    if (editingId.value) {
      await updateMedication(editingId.value, payload)
      ElMessage.success('已更新用药登记')
    } else {
      await createMedication({ ...payload, patientId: form.patientId })
      ElMessage.success('用药登记成功')
    }
    dialogVisible.value = false
    load()
  } finally {
    saving.value = false
  }
}

function goReminder(row) {
  router.push({ path: '/medication-reminder', query: { patientId: row.patientId } })
}

onMounted(load)
</script>

<template>
  <div class="page-head">
    <div>
      <div class="crumb">首页 / 用药管理</div>
      <h1>用药管理</h1>
      <div class="sub">用药方案登记与提醒设置；依从性分析由后续功能接入，换药停药一律转医生处理。</div>
    </div>
    <div class="spacer" />
  </div>

  <div class="card">
    <div class="filter">
      <div class="f">
        <label>患者</label>
        <input v-model="query.keyword" class="input" placeholder="姓名 / 档案号" @keyup.enter="search" />
      </div>
      <div class="f">
        <label>依从性</label>
        <select v-model="query.adherence" class="select">
          <option value="">全部</option>
          <option>规律</option>
          <option>间断</option>
          <option>不服药</option>
        </select>
      </div>
      <div class="spacer" />
      <button class="btn" :disabled="loading" @click="search">查询</button>
      <button class="btn btn-primary" @click="openCreate">＋ 登记用药</button>
    </div>

    <div class="table-wrap">
      <table class="table">
        <thead>
          <tr>
            <th>患者</th><th>药品</th><th>剂量</th><th>频次</th>
            <th>开始日期</th><th>结束日期</th><th>依从性</th><th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in list" :key="row.id">
            <td><b>{{ row.patientName }}</b></td>
            <td>{{ row.drugName }}</td>
            <td>{{ row.dosage }}</td>
            <td>{{ row.freq }}</td>
            <td class="num">{{ row.startDate }}</td>
            <td class="num">{{ row.endDate || '—' }}</td>
            <td>
              <span v-if="row.adherenceLevel" :class="['tag', adherenceTags[row.adherenceLevel] || 'tag-plain']">
                <span class="dot" />{{ row.adherenceLevel }}
              </span>
              <span v-else class="tag tag-plain"><span class="dot" />未评估</span>
            </td>
            <td class="actions">
              <a href="javascript:void(0)" @click="openEdit(row)">编辑登记</a>
              <a href="javascript:void(0)" @click="goReminder(row)">提醒设置</a>
            </td>
          </tr>
          <tr v-if="!loading && list.length === 0">
            <td colspan="8" style="text-align:center;color:var(--c-text-3);padding:32px 0">暂无用药记录</td>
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

  <el-dialog
    v-model="dialogVisible"
    :title="editingId ? '编辑用药登记' : '登记用药'"
    width="480px"
  >
    <div class="field">
      <label>患者<span class="req">*</span></label>
      <el-select
        v-model="form.patientId"
        filterable
        remote
        :remote-method="searchPatients"
        :loading="patientLoading"
        :disabled="!!editingId"
        placeholder="输入姓名 / 档案号搜索在管患者"
        style="width: 100%"
      >
        <el-option
          v-for="p in patientOpts"
          :key="p.id"
          :value="p.id"
          :label="`${p.name}（${p.patientNo} · ${p.riskLevel}）`"
        />
      </el-select>
    </div>
    <div class="field">
      <label>药品名称<span class="req">*</span></label>
      <input v-model="form.drugName" class="input" maxlength="64" placeholder="如：苯磺酸氨氯地平片" />
    </div>
    <div style="display:flex; gap:12px">
      <div class="field" style="flex:1">
        <label>剂量<span class="req">*</span></label>
        <input v-model="form.dosage" class="input" maxlength="32" placeholder="如：5 mg" />
      </div>
      <div class="field" style="flex:1">
        <label>频次<span class="req">*</span></label>
        <input v-model="form.freq" class="input" maxlength="32" placeholder="如：每日 1 次" />
      </div>
    </div>
    <div style="display:flex; gap:12px">
      <div class="field" style="flex:1">
        <label>开始日期<span class="req">*</span></label>
        <el-date-picker v-model="form.startDate" type="date" value-format="YYYY-MM-DD" style="width: 100%" />
      </div>
      <div class="field" style="flex:1">
        <label>结束日期</label>
        <el-date-picker v-model="form.endDate" type="date" value-format="YYYY-MM-DD" style="width: 100%" />
      </div>
    </div>
    <div class="field">
      <label>依从性</label>
      <select v-model="form.adherenceLevel" class="select">
        <option value="">暂不评估</option>
        <option>规律</option>
        <option>间断</option>
        <option>不服药</option>
      </select>
    </div>
    <div class="hint">涉及换药、停药请转家庭医生处理；结束日期仅在做停药/换药登记时填写。</div>
    <template #footer>
      <button class="btn" @click="dialogVisible = false">取消</button>
      <button class="btn btn-primary" :disabled="saving" @click="save">保存</button>
    </template>
  </el-dialog>
</template>
