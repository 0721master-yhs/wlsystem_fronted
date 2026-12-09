<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h2>病种维护</h2>
        <p class="hint">
          病种目录是所有档案、随访规范的基础数据。编码一旦被使用就不可修改，停用只是不再出现在新建档案的下拉里。
        </p>
      </div>
    </div>

    <div class="card">
      <div class="filter">
        <div class="f">
          <label>关键字</label>
          <input
            v-model="filters.keyword"
            class="input"
            type="text"
            placeholder="病种编码或名称"
            @keyup.enter="load()"
          />
        </div>
        <div class="f">
          <label>状态</label>
          <select v-model="filters.status" class="select" @change="load()">
            <option value="">全部</option>
            <option value="启用">启用</option>
            <option value="停用">停用</option>
          </select>
        </div>
        <div class="spacer"></div>
        <button class="btn" @click="load()">查询</button>
        <button class="btn" @click="reset()">重置</button>
        <button class="btn btn-primary" :disabled="!canEdit" @click="openCreate()">＋ 新建病种</button>
      </div>

      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th style="width: 110px">编码</th>
              <th style="width: 160px">病种名称</th>
              <th style="width: 120px">管理类型</th>
              <th style="width: 130px">推荐随访</th>
              <th>分层依据</th>
              <th style="width: 96px">在用档案</th>
              <th style="width: 88px">规范条数</th>
              <th style="width: 80px">状态</th>
              <th style="width: 150px">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in list" :key="row.id">
              <td><span class="mono">{{ row.diseaseCode }}</span></td>
              <td><strong>{{ row.diseaseName }}</strong></td>
              <td>{{ row.manageType }}</td>
              <td>{{ row.followupFreq || '—' }}</td>
              <td class="cell-rule" :title="row.levelRule || ''">{{ row.levelRule || '—' }}</td>
              <td>{{ row.patientCount }}</td>
              <td>{{ row.specCount }}</td>
              <td>
                <span class="tag" :class="row.status === '启用' ? 'tag-low' : 'tag-plain'">{{ row.status }}</span>
              </td>
              <td class="ops">
                <button class="btn-link" :disabled="!canEdit" @click="openEdit(row)">编辑</button>
                <button
                  class="btn-link"
                  :class="{ danger: row.status === '启用' }"
                  :disabled="!canEdit"
                  @click="toggleStatus(row)"
                >
                  {{ row.status === '启用' ? '停用' : '启用' }}
                </button>
              </td>
            </tr>
            <tr v-if="list.length === 0">
              <td colspan="9"><div class="empty">没有符合条件的病种</div></td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="pager">
        <span>共 {{ list.length }} 条</span>
      </div>
    </div>

    <el-drawer
      v-model="drawer.visible"
      :title="drawer.editing ? '编辑病种' : '新建病种'"
      size="460px"
      :close-on-click-modal="false"
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="96px">
        <el-form-item label="病种编码" prop="diseaseCode">
          <el-input
            v-model="form.diseaseCode"
            :disabled="drawer.editing"
            placeholder="大写字母开头，如 HYP、T2DM"
            maxlength="20"
          />
          <div v-if="drawer.editing" class="form-tip">编码被档案与规范引用，不可修改</div>
        </el-form-item>
        <el-form-item label="病种名称" prop="diseaseName">
          <el-input v-model="form.diseaseName" placeholder="如 高血压" maxlength="32" />
        </el-form-item>
        <el-form-item label="管理类型" prop="manageType">
          <el-input v-model="form.manageType" placeholder="如 社区管理 / 专病管理" maxlength="20" />
        </el-form-item>
        <el-form-item label="推荐随访">
          <el-input v-model="form.followupFreq" placeholder="如 每季度 1 次" maxlength="20" />
        </el-form-item>
        <el-form-item label="分层依据">
          <el-input
            v-model="form.levelRule"
            type="textarea"
            :rows="5"
            maxlength="500"
            show-word-limit
            placeholder="如 按血压分级 + 并发症 + 依从性加权评分分层"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <button class="btn" @click="drawer.visible = false">取消</button>
        <button class="btn btn-primary" :disabled="saving" @click="submit()">
          {{ saving ? '保存中…' : '保存' }}
        </button>
      </template>
    </el-drawer>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useUserStore } from '@/stores/user'
import {
  changeDiseaseStatusApi,
  createDiseaseApi,
  listDiseasesApi,
  updateDiseaseApi
} from '@/api/disease'

const userStore = useUserStore()
const canEdit = computed(() => userStore.hasPerm('disease:edit'))

const filters = reactive({ keyword: '', status: '' })
const list = ref([])
const saving = ref(false)

const drawer = reactive({ visible: false, editing: false, id: null })
const formRef = ref(null)
const form = reactive({
  diseaseCode: '',
  diseaseName: '',
  manageType: '社区管理',
  followupFreq: '',
  levelRule: ''
})

const rules = {
  diseaseCode: [
    { required: true, message: '请填写病种编码', trigger: 'blur' },
    {
      pattern: /^[A-Za-z][A-Za-z0-9_]{1,19}$/,
      message: '字母开头，只能用字母、数字、下划线（2~20 位）',
      trigger: 'blur'
    }
  ],
  diseaseName: [{ required: true, message: '请填写病种名称', trigger: 'blur' }],
  manageType: [{ required: true, message: '请填写管理类型', trigger: 'blur' }]
}

async function load() {
  try {
    list.value = await listDiseasesApi({
      keyword: filters.keyword || undefined,
      status: filters.status || undefined
    })
  } catch (e) {
    list.value = []
  }
}

function reset() {
  filters.keyword = ''
  filters.status = ''
  load()
}

function fillForm(row) {
  form.diseaseCode = row.diseaseCode
  form.diseaseName = row.diseaseName
  form.manageType = row.manageType
  form.followupFreq = row.followupFreq || ''
  form.levelRule = row.levelRule || ''
}

function openCreate() {
  drawer.editing = false
  drawer.id = null
  fillForm({ diseaseCode: '', diseaseName: '', manageType: '社区管理', followupFreq: '', levelRule: '' })
  drawer.visible = true
}

function openEdit(row) {
  drawer.editing = true
  drawer.id = row.id
  fillForm(row)
  drawer.visible = true
}

async function submit() {
  if (!formRef.value) return
  try {
    await formRef.value.validate()
  } catch (e) {
    return
  }
  saving.value = true
  const payload = {
    diseaseCode: form.diseaseCode,
    diseaseName: form.diseaseName,
    manageType: form.manageType,
    followupFreq: form.followupFreq,
    levelRule: form.levelRule
  }
  try {
    if (drawer.editing) {
      await updateDiseaseApi(drawer.id, payload)
      ElMessage.success('病种已更新')
    } else {
      await createDiseaseApi(payload)
      ElMessage.success('病种已新增')
    }
    drawer.visible = false
    load()
  } catch (e) {
    // 具体原因（编码重复、编码不可改等）由 request 拦截器统一提示
  } finally {
    saving.value = false
  }
}

async function toggleStatus(row) {
  const next = row.status === '启用' ? '停用' : '启用'
  const tip =
    next === '停用'
      ? `停用「${row.diseaseName}」后，新建档案时不再出现该病种；已建档的 ${row.patientCount} 份档案不受影响。`
      : `重新启用「${row.diseaseName}」？`
  try {
    await ElMessageBox.confirm(tip, `${next}病种`, {
      confirmButtonText: `确认${next}`,
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch (e) {
    return
  }
  try {
    await changeDiseaseStatusApi(row.id, next)
    ElMessage.success(`已${next}`)
    load()
  } catch (e) {
    // 拦截器已提示
  }
}

onMounted(load)
</script>

<style scoped>
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
  color: var(--c-text-2);
}

.cell-rule {
  max-width: 320px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ops {
  white-space: nowrap;
}

.form-tip {
  margin-top: 4px;
  font-size: 12px;
  color: var(--c-text-3);
  line-height: 1.4;
}
</style>
