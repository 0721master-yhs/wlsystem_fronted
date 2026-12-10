<script setup>
import { onMounted, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { accessCheckApi, grantAccessApi, listAccessLogsApi, listGrantsApi } from '@/api/patient'

const props = defineProps({
  patientId: { type: [Number, String], default: null }
})

const check = ref(null)
const grants = ref([])
const logs = ref([])
const loading = ref(false)
const grantVisible = ref(false)
const saving = ref(false)
const formRef = ref()
const form = ref({ purpose: '', hours: 24 })
const rules = {
  purpose: [
    { required: true, message: '请填写调阅用途', trigger: 'blur' },
    { max: 100, message: '用途不能超过 100 个字符', trigger: 'blur' }
  ]
}

async function load() {
  if (!props.patientId) return
  loading.value = true
  try {
    const [c, g, l] = await Promise.all([
      accessCheckApi(props.patientId),
      listGrantsApi(props.patientId),
      listAccessLogsApi(props.patientId)
    ])
    check.value = c
    grants.value = g || []
    logs.value = l || []
  } catch (e) {
    check.value = null
  } finally {
    loading.value = false
  }
}

function openGrant() {
  form.value = { purpose: '', hours: 24 }
  grantVisible.value = true
  formRef.value?.clearValidate?.()
}

async function submitGrant() {
  if (!formRef.value) return
  await formRef.value.validate(async (valid) => {
    if (!valid) return
    saving.value = true
    try {
      await grantAccessApi(props.patientId, {
        purpose: form.value.purpose.trim(),
        hours: form.value.hours
      })
      ElMessage.success('已登记调阅授权')
      grantVisible.value = false
      await load()
    } catch (e) {
      // 拦截器统一提示
    } finally {
      saving.value = false
    }
  })
}

watch(() => props.patientId, load)
onMounted(load)
</script>

<template>
  <div class="section-head">
    <h4>调阅授权 <span class="hint">（F1-05 跨团队调阅需授权并留痕）</span></h4>
    <button
      v-if="check && !check.sameTeam && !check.admin"
      class="btn btn-sm btn-primary"
      @click="openGrant"
    >
      ＋ 申请跨团队授权
    </button>
  </div>

  <div v-if="loading" class="hint">加载中…</div>

  <div v-else-if="check" class="access-box">
    <div class="access-line">
      <span class="tag" :class="check.canAccess ? 'tag-low' : 'tag-high'">
        <span class="dot" />{{ check.canAccess ? '可调阅' : '不可调阅' }}
      </span>
      <span class="hint">{{ check.reason }}</span>
    </div>
    <div class="hint">
      患者团队：{{ check.patientTeam || '—' }}　我的团队：{{ check.userTeam || '—' }}
      <template v-if="check.grantExpireAt">　授权到期：{{ check.grantExpireAt }}</template>
    </div>
  </div>

  <div v-if="grants.length" class="sub-block">
    <div class="sub-title">授权记录</div>
    <table class="table">
      <thead>
        <tr><th>被授权人</th><th>用途</th><th>到期时间</th><th>状态</th></tr>
      </thead>
      <tbody>
        <tr v-for="g in grants" :key="g.id">
          <td>{{ g.userName }}</td>
          <td>{{ g.purpose }}</td>
          <td class="num">{{ g.expireAt }}</td>
          <td>
            <span class="tag" :class="g.valid ? 'tag-low' : 'tag-plain'">
              <span class="dot" />{{ g.valid ? '有效' : '已过期' }}
            </span>
          </td>
        </tr>
      </tbody>
    </table>
  </div>

  <div v-if="logs.length" class="sub-block">
    <div class="sub-title">调阅记录（最近 {{ Math.min(logs.length, 5) }} 条）</div>
    <table class="table">
      <thead>
        <tr><th>调阅人</th><th>团队</th><th>类型</th><th>用途</th><th>时间</th></tr>
      </thead>
      <tbody>
        <tr v-for="l in logs.slice(0, 5)" :key="l.id">
          <td>{{ l.userName }}</td>
          <td>{{ l.teamName || '—' }}</td>
          <td>
            <span class="tag" :class="l.accessType === '跨团队授权' ? 'tag-mid' : 'tag-info'">
              <span class="dot" />{{ l.accessType }}
            </span>
          </td>
          <td>{{ l.purpose || '—' }}</td>
          <td class="num">{{ l.createdAt }}</td>
        </tr>
      </tbody>
    </table>
  </div>

  <el-dialog v-model="grantVisible" title="申请跨团队调阅授权" width="440px" :close-on-click-modal="false">
    <el-form ref="formRef" :model="form" :rules="rules" label-width="88px">
      <el-form-item label="调阅用途" prop="purpose">
        <el-input
          v-model="form.purpose"
          type="textarea"
          :rows="2"
          maxlength="100"
          show-word-limit
          placeholder="如：跨团队会诊、上级医院转诊核实"
        />
      </el-form-item>
      <el-form-item label="有效时长">
        <el-select v-model="form.hours" style="width: 100%">
          <el-option :value="2" label="2 小时" />
          <el-option :value="8" label="8 小时" />
          <el-option :value="24" label="24 小时（默认）" />
          <el-option :value="72" label="72 小时（上限）" />
        </el-select>
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="grantVisible = false">取消</el-button>
      <el-button type="primary" :loading="saving" @click="submitGrant">提交授权</el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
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
.access-box {
  border: 1px solid var(--c-border);
  border-radius: var(--r-md);
  padding: 10px 12px;
  background: #fafcff;
}
.access-line {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
  font-size: 12.5px;
}
.sub-block {
  margin-top: 10px;
}
.sub-title {
  font-size: 12.5px;
  color: var(--c-text-2);
  margin-bottom: 4px;
}
.hint {
  font-size: 12px;
  color: var(--c-text-3);
  line-height: 1.6;
}
</style>
