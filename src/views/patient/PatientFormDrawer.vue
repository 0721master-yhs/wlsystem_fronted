<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { createPatientApi, getPatientApi, listPatientDiseasesApi, updatePatientApi } from '@/api/patient'
import { listDiseasesApi, listDoctorsApi } from '@/api/meta'
import { dictOptions, loadDicts } from '@/utils/dict'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  /** 编辑时传患者 ID；为空表示新建 */
  patientId: { type: [Number, String], default: null }
})
const emit = defineEmits(['update:modelValue', 'created', 'updated'])

const visible = computed({
  get: () => props.modelValue,
  set: (v) => emit('update:modelValue', v)
})

const isEdit = computed(() => props.patientId !== null && props.patientId !== undefined && props.patientId !== '')

const formRef = ref()
const saving = ref(false)
const loadingPatient = ref(false)
const doctors = ref([])
const diseases = ref([])
// 初始分层选项来自数据字典（F1-06），接口不可用时退回固定四项
const riskOptions = ref([
  { value: '低危', label: '低危' },
  { value: '中危', label: '中危' },
  { value: '高危', label: '高危' },
  { value: '极高危', label: '极高危' }
])
const genderOptions = ref([
  { value: '男', label: '男' },
  { value: '女', label: '女' }
])

const emptyForm = () => ({
  name: '',
  gender: '男',
  birthday: '',
  address: '',
  doctorId: null,
  riskLevel: '低危',
  signFlag: 1,
  diseaseIds: []
})

const form = reactive(emptyForm())

const rules = {
  name: [
    { required: true, message: '请输入姓名', trigger: 'blur' },
    { max: 32, message: '姓名不能超过 32 个字符', trigger: 'blur' }
  ],
  gender: [{ required: true, message: '请选择性别', trigger: 'change' }],
  address: [
    { required: true, message: '请输入居住地址', trigger: 'blur' },
    { max: 128, message: '地址不能超过 128 个字符', trigger: 'blur' }
  ],
  doctorId: [{ required: true, message: '请选择签约医生', trigger: 'change' }]
}

async function loadMeta() {
  try {
    const [d, s] = await Promise.all([listDoctorsApi(), listDiseasesApi()])
    doctors.value = d || []
    diseases.value = s || []
  } catch (e) {
    doctors.value = []
    diseases.value = []
  }
  await loadDicts()
  const risk = dictOptions('risk_level')
  if (risk.length > 0) riskOptions.value = risk
  const gender = dictOptions('gender')
  if (gender.length > 0) genderOptions.value = gender
}

async function loadPatient() {
  loadingPatient.value = true
  try {
    const [p, ds] = await Promise.all([
      getPatientApi(props.patientId),
      listPatientDiseasesApi(props.patientId)
    ])
    form.name = p.name || ''
    form.gender = p.gender || '男'
    form.birthday = p.birthday || ''
    form.address = p.address || ''
    form.doctorId = p.doctorId ?? null
    form.riskLevel = p.riskLevel || '低危'
    form.signFlag = p.signFlag ?? 1
    form.diseaseIds = (ds || []).map((d) => d.diseaseId)
  } catch (e) {
    // 统一错误提示已由 axios 拦截器处理
    visible.value = false
  } finally {
    loadingPatient.value = false
  }
}

watch(visible, async (open) => {
  if (!open) return
  Object.assign(form, emptyForm())
  formRef.value?.clearValidate?.()
  await loadMeta()
  if (isEdit.value) {
    await loadPatient()
  }
})

async function submit() {
  if (!formRef.value) return
  await formRef.value.validate(async (valid) => {
    if (!valid) return
    saving.value = true
    try {
      const payload = {
        name: form.name.trim(),
        gender: form.gender,
        birthday: form.birthday || null,
        address: form.address.trim(),
        doctorId: form.doctorId,
        signFlag: form.signFlag,
        diseaseIds: form.diseaseIds
      }
      if (isEdit.value) {
        const data = await updatePatientApi(props.patientId, payload)
        ElMessage.success('档案已保存')
        visible.value = false
        emit('updated', data)
      } else {
        payload.riskLevel = form.riskLevel
        const data = await createPatientApi(payload)
        ElMessage.success(`建档成功，档案号 ${data.patientNo}`)
        visible.value = false
        emit('created', data)
      }
    } catch (e) {
      // 统一错误提示已由 axios 拦截器处理（如“已存在同名同生日的档案”）
    } finally {
      saving.value = false
    }
  })
}

function close() {
  visible.value = false
}

defineExpose({ loadMeta })
</script>

<template>
  <el-drawer v-model="visible" :title="isEdit ? '编辑患者档案' : '新建患者档案'" size="560px" :close-on-click-modal="false">
    <el-form ref="formRef" v-loading="loadingPatient" :model="form" :rules="rules" label-width="96px" label-position="right">
      <el-form-item label="姓名" prop="name">
        <el-input v-model="form.name" maxlength="32" show-word-limit placeholder="请输入患者姓名" />
      </el-form-item>

      <el-form-item label="性别" prop="gender">
        <el-radio-group v-model="form.gender">
          <el-radio v-for="g in genderOptions" :key="g.value" :value="g.value">{{ g.label }}</el-radio>
        </el-radio-group>
      </el-form-item>

      <el-form-item label="出生日期" prop="birthday">
        <el-date-picker
          v-model="form.birthday"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="选择出生日期"
          style="width: 100%"
        />
        <div class="hint">留空也可以，但填了才能自动算年龄、做同名判重</div>
      </el-form-item>

      <el-form-item label="居住地址" prop="address">
        <el-input v-model="form.address" maxlength="128" show-word-limit placeholder="如：郫都区德源街道 12 号" />
      </el-form-item>

      <el-form-item label="签约医生" prop="doctorId">
        <el-select v-model="form.doctorId" placeholder="请选择" style="width: 100%">
          <el-option
            v-for="d in doctors"
            :key="d.id"
            :label="`${d.name}（${d.title} · ${d.teamName}）`"
            :value="d.id"
          />
        </el-select>
      </el-form-item>

      <el-form-item label="慢病病种">
        <el-checkbox-group v-model="form.diseaseIds">
          <el-checkbox v-for="s in diseases" :key="s.id" :value="s.id">{{ s.diseaseName }}</el-checkbox>
        </el-checkbox-group>
        <div class="hint">可多选，对应 F1-02 慢病病种登记</div>
      </el-form-item>

      <el-form-item v-if="!isEdit" label="初始分层">
        <el-select v-model="form.riskLevel" style="width: 100%">
          <el-option v-for="r in riskOptions" :key="r.value" :label="r.label" :value="r.value" />
        </el-select>
        <div class="hint">分层建议由 F1-03 按指标与并发症给出，此处为建档时的初始值</div>
      </el-form-item>
      <el-form-item v-else label="风险分层">
        <span class="tag" :class="form.riskLevel === '极高危' ? 'tag-critical' : form.riskLevel === '高危' ? 'tag-high' : form.riskLevel === '中危' ? 'tag-mid' : 'tag-low'">
          {{ form.riskLevel }}
        </span>
        <div class="hint">风险分层请在档案详情中通过「调整分层」修改（会记录确认原因与操作人）</div>
      </el-form-item>

      <el-form-item label="是否签约">
        <el-switch v-model="form.signFlag" :active-value="1" :inactive-value="0" />
      </el-form-item>
    </el-form>

    <template #footer>
      <div style="display: flex; justify-content: flex-end; gap: 8px">
        <el-button @click="close">取消</el-button>
        <el-button type="primary" :loading="saving" :disabled="loadingPatient" @click="submit">
          {{ isEdit ? '保存修改' : '保存并建档' }}
        </el-button>
      </div>
    </template>
  </el-drawer>
</template>

<style scoped>
.hint {
  font-size: 12px;
  color: var(--c-text-3);
  line-height: 1.5;
  margin-top: 2px;
}
</style>
