<script setup>
import { computed, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  addPatientDiseaseApi,
  getPatientApi,
  listPatientDiseasesApi,
  removePatientDiseaseApi
} from '@/api/patient'
import { listDiseasesApi } from '@/api/meta'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  patientId: { type: [Number, String], default: null }
})
const emit = defineEmits(['update:modelValue', 'changed'])

const visible = computed({
  get: () => props.modelValue,
  set: (v) => emit('update:modelValue', v)
})

const loading = ref(false)
const detail = ref(null)
const diseaseList = ref([])

// 登记病种弹窗
const addVisible = ref(false)
const adding = ref(false)
const diseaseOptions = ref([])
const addFormRef = ref()
const addForm = ref({ diseaseId: null, confirmedAt: '', complication: '' })
const addRules = {
  diseaseId: [{ required: true, message: '请选择病种', trigger: 'change' }]
}

const riskClass = (level) => ({
  低危: 'tag-low',
  中危: 'tag-mid',
  高危: 'tag-high',
  极高危: 'tag-critical'
}[level] || 'tag-plain')

const statusClass = (status) => ({
  在管: 'tag-info',
  失访: 'tag-high',
  转出: 'tag-plain'
}[status] || 'tag-plain')

async function loadDetail(id) {
  loading.value = true
  detail.value = null
  diseaseList.value = []
  try {
    const [d, ds] = await Promise.all([getPatientApi(id), listPatientDiseasesApi(id)])
    detail.value = d
    diseaseList.value = ds || []
  } catch (e) {
    detail.value = null
  } finally {
    loading.value = false
  }
}

async function loadDiseaseOptions() {
  try {
    diseaseOptions.value = (await listDiseasesApi()) || []
  } catch (e) {
    diseaseOptions.value = []
  }
}

function openAdd() {
  addForm.value = { diseaseId: null, confirmedAt: '', complication: '' }
  addVisible.value = true
  loadDiseaseOptions()
  addFormRef.value?.clearValidate?.()
}

async function submitAdd() {
  if (!addFormRef.value) return
  await addFormRef.value.validate(async (valid) => {
    if (!valid) return
    adding.value = true
    try {
      diseaseList.value = await addPatientDiseaseApi(props.patientId, {
        diseaseId: addForm.value.diseaseId,
        confirmedAt: addForm.value.confirmedAt || null,
        complication: addForm.value.complication || null
      })
      ElMessage.success('病种登记成功')
      addVisible.value = false
      await refreshAfterChange()
    } catch (e) {
      // 错误提示由 axios 拦截器统一处理
    } finally {
      adding.value = false
    }
  })
}

async function removeDisease(row) {
  try {
    await ElMessageBox.confirm(
      `确定取消「${row.diseaseName}」的登记吗？该患者的随访计划可能需要相应调整。`,
      '取消病种登记',
      { type: 'warning', confirmButtonText: '确定取消', cancelButtonText: '再想想' }
    )
  } catch (e) {
    return
  }
  try {
    diseaseList.value = await removePatientDiseaseApi(props.patientId, row.diseaseId)
    ElMessage.success('已取消登记')
    await refreshAfterChange()
  } catch (e) {
    // 拦截器已提示
  }
}

async function refreshAfterChange() {
  // 病种变化会影响详情里的 diseaseNames 与列表的“慢病病种”列
  detail.value = await getPatientApi(props.patientId)
  emit('changed')
}

watch(
  () => [visible.value, props.patientId],
  ([open, id]) => {
    if (open && id) loadDetail(id)
  },
  { immediate: true }
)
</script>

<template>
  <el-drawer v-model="visible" title="档案详情" size="560px">
    <div v-if="loading" class="hint" style="padding: 24px; text-align: center">加载中…</div>

    <div v-else-if="!detail" class="hint" style="padding: 24px; text-align: center">未找到档案</div>

    <div v-else>
      <div class="detail-head">
        <div class="avatar-lg">{{ detail.name.slice(0, 1) }}</div>
        <div>
          <div class="name-line">
            <b class="name">{{ detail.name }}</b>
            <span class="tag" :class="riskClass(detail.riskLevel)"><span class="dot" />{{ detail.riskLevel }}</span>
            <span class="tag" :class="statusClass(detail.status)"><span class="dot" />{{ detail.status }}</span>
          </div>
          <div class="hint">{{ detail.gender }} · {{ detail.age ?? '—' }} 岁 · {{ detail.patientNo }}</div>
        </div>
      </div>

      <el-descriptions :column="1" border size="small">
        <el-descriptions-item label="出生日期">{{ detail.birthday || '—' }}</el-descriptions-item>
        <el-descriptions-item label="居住地址">{{ detail.address || '—' }}</el-descriptions-item>
        <el-descriptions-item label="签约医生">{{ detail.doctorName || '—' }}</el-descriptions-item>
        <el-descriptions-item label="是否签约">{{ detail.signFlag === 1 ? '已签约' : '未签约' }}</el-descriptions-item>
        <el-descriptions-item label="建档时间">{{ detail.createdAt || '—' }}</el-descriptions-item>
      </el-descriptions>

      <div class="section-head">
        <h4>慢病病种 <span class="hint">（F1-02 登记）</span></h4>
        <button class="btn btn-sm btn-primary" @click="openAdd">＋ 登记病种</button>
      </div>

      <div v-if="diseaseList.length === 0" class="empty-block">
        尚未登记病种。慢病病种是随访计划与预警规则的基础，建议先登记。
      </div>

      <table v-else class="table">
        <thead>
          <tr>
            <th>病种</th>
            <th>确诊日期</th>
            <th>并发症</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in diseaseList" :key="row.diseaseId">
            <td><b>{{ row.diseaseName }}</b> <span class="hint">{{ row.diseaseCode }}</span></td>
            <td class="num">{{ row.confirmedAt || '—' }}</td>
            <td>{{ row.complication || '—' }}</td>
            <td class="actions">
              <a href="javascript:void(0)" @click="removeDisease(row)">取消登记</a>
            </td>
          </tr>
        </tbody>
      </table>

      <div class="hint" style="margin-top: 12px">
        调阅授权（F1-05）、风险分层建议（F1-03）将在后续功能中补充。
      </div>
    </div>

    <el-dialog v-model="addVisible" title="登记慢病病种" width="460px" :close-on-click-modal="false">
      <el-form ref="addFormRef" :model="addForm" :rules="addRules" label-width="88px">
        <el-form-item label="病种" prop="diseaseId">
          <el-select v-model="addForm.diseaseId" placeholder="请选择病种" style="width: 100%">
            <el-option v-for="d in diseaseOptions" :key="d.id" :label="d.diseaseName" :value="d.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="确诊日期">
          <el-date-picker
            v-model="addForm.confirmedAt"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="可不填"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="并发症">
          <el-input
            v-model="addForm.complication"
            type="textarea"
            :rows="2"
            maxlength="128"
            show-word-limit
            placeholder="如：糖尿病肾病（Ⅰ 期），可不填"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="addVisible = false">取消</el-button>
        <el-button type="primary" :loading="adding" @click="submitAdd">保存</el-button>
      </template>
    </el-dialog>
  </el-drawer>
</template>

<style scoped>
.detail-head {
  display: flex;
  gap: 12px;
  align-items: center;
  margin-bottom: 16px;
}
.avatar-lg {
  width: 46px;
  height: 46px;
  border-radius: 50%;
  background: var(--c-primary-50);
  color: var(--c-primary);
  display: grid;
  place-items: center;
  font-size: 18px;
  font-weight: 600;
}
.name-line {
  display: flex;
  align-items: center;
  gap: 8px;
}
.name {
  font-size: 16px;
}
.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 18px 0 8px;
}
.section-head h4 {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
}
.empty-block {
  border: 1px dashed var(--c-border);
  border-radius: var(--r-md);
  padding: 18px;
  text-align: center;
  color: var(--c-text-3);
  font-size: 12.5px;
  line-height: 1.7;
  background: var(--c-bg);
}
.hint {
  font-size: 12px;
  color: var(--c-text-3);
  line-height: 1.6;
}
</style>
