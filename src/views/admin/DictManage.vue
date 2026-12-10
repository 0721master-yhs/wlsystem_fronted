<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  changeDictStatusApi,
  createDictItemApi,
  listDictItemsApi,
  listDictTypesApi,
  updateDictItemApi
} from '@/api/dict'
import { reloadDicts } from '@/utils/dict'

const types = ref([])
const activeType = ref('')
const items = ref([])
const loading = ref(false)
const keyword = ref('')
const statusFilter = ref('')

const drawerVisible = ref(false)
const editingId = ref(null)
const saving = ref(false)

const form = reactive({
  dictType: '',
  dictCode: '',
  dictLabel: '',
  sortNo: 0,
  status: 1,
  remark: ''
})

const isEditing = computed(() => editingId.value !== null)
const activeTypeInfo = computed(
  () => types.value.find((t) => t.dictType === activeType.value) || {}
)

async function loadTypes() {
  types.value = (await listDictTypesApi().catch(() => [])) || []
  if (!activeType.value && types.value.length > 0) {
    activeType.value = types.value[0].dictType
  }
}

async function loadItems() {
  if (!activeType.value) return
  loading.value = true
  try {
    const params = { type: activeType.value }
    if (keyword.value.trim()) params.keyword = keyword.value.trim()
    if (statusFilter.value !== '') params.status = Number(statusFilter.value)
    items.value = (await listDictItemsApi(params)) || []
  } catch (e) {
    items.value = []
  } finally {
    loading.value = false
  }
}

async function loadAll() {
  await loadTypes()
  await loadItems()
}

function onTabChange() {
  keyword.value = ''
  statusFilter.value = ''
  loadItems()
}

function resetFilter() {
  keyword.value = ''
  statusFilter.value = ''
  loadItems()
}

function nextSortNo() {
  const max = items.value.reduce((m, i) => Math.max(m, i.sortNo || 0), 0)
  return max + 10
}

function openCreate() {
  editingId.value = null
  Object.assign(form, {
    dictType: activeType.value,
    dictCode: '',
    dictLabel: '',
    sortNo: nextSortNo(),
    status: 1,
    remark: ''
  })
  drawerVisible.value = true
}

function openEdit(row) {
  editingId.value = row.id
  Object.assign(form, {
    dictType: row.dictType,
    dictCode: row.dictCode,
    dictLabel: row.dictLabel,
    sortNo: row.sortNo,
    status: row.status,
    remark: row.remark || ''
  })
  drawerVisible.value = true
}

async function submit() {
  if (!form.dictCode.trim()) {
    ElMessage.warning('请填写字典取值（业务表里存的就是它）')
    return
  }
  if (!form.dictLabel.trim()) {
    ElMessage.warning('请填写显示名称')
    return
  }
  saving.value = true
  try {
    const payload = {
      dictType: form.dictType,
      dictCode: form.dictCode.trim(),
      dictLabel: form.dictLabel.trim(),
      sortNo: Number(form.sortNo) || 0,
      status: form.status,
      remark: form.remark.trim() || null
    }
    if (isEditing.value) {
      await updateDictItemApi(editingId.value, payload)
      ElMessage.success('已保存')
    } else {
      await createDictItemApi(payload)
      ElMessage.success('已新增')
    }
    drawerVisible.value = false
    await loadAll()
    await reloadDicts()
  } catch (e) {
    // 错误提示由 axios 拦截器统一展示（如「同类型下已存在该取值」）
  } finally {
    saving.value = false
  }
}

async function toggleStatus(row) {
  const to = row.status === 1 ? 0 : 1
  const tip =
    to === 0
      ? `停用「${row.dictLabel}」后，新建表单里不再出现该选项；已有数据仍按原值显示，随时可以再启用。`
      : `启用「${row.dictLabel}」后，各业务页面的下拉框会重新可选它。`
  try {
    await ElMessageBox.confirm(tip, to === 0 ? '停用字典项' : '启用字典项', {
      type: 'warning',
      confirmButtonText: to === 0 ? '停用' : '启用'
    })
  } catch (e) {
    return
  }
  try {
    await changeDictStatusApi(row.id, to)
    ElMessage.success(to === 0 ? '已停用' : '已启用')
    await loadItems()
    await reloadDicts()
  } catch (e) {
    // 拦截器已提示
  }
}

onMounted(loadAll)
</script>

<template>
  <div class="page-head">
    <div>
      <div class="crumb">系统设置 / 数据字典</div>
      <h1>数据字典</h1>
      <div class="sub">
        维护风险分层、随访方式、预警类型等枚举值；业务表存的是“取值”，改名只影响显示，改取值会让历史数据失配。
      </div>
    </div>
    <div class="spacer" />
    <button class="btn" @click="loadAll">刷新</button>
    <button class="btn btn-primary" @click="openCreate">＋ 新增字典项</button>
  </div>

  <div class="card">
    <el-tabs v-model="activeType" class="dict-tabs" @tab-change="onTabChange">
      <el-tab-pane
        v-for="t in types"
        :key="t.dictType"
        :name="t.dictType"
        :label="`${t.typeName}（${t.enabledCount}/${t.itemCount}）`"
      />
    </el-tabs>

    <div class="filter">
      <div class="f">
        <label>取值 / 显示名称</label>
        <input
          v-model="keyword"
          class="input"
          placeholder="支持模糊搜索"
          @keyup.enter="loadItems"
        />
      </div>
      <div class="f">
        <label>状态</label>
        <select v-model="statusFilter" class="select" @change="loadItems">
          <option value="">全部</option>
          <option value="1">启用</option>
          <option value="0">停用</option>
        </select>
      </div>
      <div class="spacer" />
      <button class="btn" @click="resetFilter">重置</button>
      <button class="btn btn-primary" @click="loadItems">查询</button>
    </div>

    <div class="table-wrap">
      <table class="table">
        <thead>
          <tr>
            <th style="width: 80px">排序</th>
            <th>取值（dict_code）</th>
            <th>显示名称</th>
            <th>所属类型</th>
            <th>状态</th>
            <th>备注</th>
            <th style="width: 130px">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="loading">
            <td colspan="7" style="text-align: center; padding: 32px; color: var(--c-text-3)">
              加载中…
            </td>
          </tr>
          <tr v-else-if="items.length === 0">
            <td colspan="7">
              <div class="empty">
                <div class="box">◌</div>
                <div>该类型下还没有字典项</div>
                <div class="hint">点右上角「新增字典项」添加第一条</div>
              </div>
            </td>
          </tr>
          <tr v-for="row in items" v-else :key="row.id">
            <td class="num">{{ row.sortNo }}</td>
            <td class="num">{{ row.dictCode }}</td>
            <td><b>{{ row.dictLabel }}</b></td>
            <td class="muted">{{ activeTypeInfo.typeName || row.dictType }}</td>
            <td>
              <span class="tag" :class="row.status === 1 ? 'tag-low' : 'tag-plain'">
                <span class="dot" />{{ row.status === 1 ? '启用' : '停用' }}
              </span>
            </td>
            <td class="muted">{{ row.remark || '—' }}</td>
            <td class="actions">
              <a href="javascript:void(0)" @click="openEdit(row)">编辑</a>
              <a href="javascript:void(0)" @click="toggleStatus(row)">
                {{ row.status === 1 ? '停用' : '启用' }}
              </a>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="pager">
      <span>共 {{ items.length }} 条</span>
      <div class="spacer" />
      <span class="hint">
        类型与取值保存后不可修改——业务数据按取值存储；新增取值请直接新增一条
      </span>
    </div>
  </div>

  <el-drawer
    v-model="drawerVisible"
    :title="isEditing ? '编辑字典项' : '新增字典项'"
    size="480px"
    :close-on-click-modal="false"
  >
    <el-form :model="form" label-width="92px">
      <el-form-item label="字典类型">
        <el-input :model-value="`${activeTypeInfo.typeName || form.dictType}（${form.dictType}）`" disabled />
      </el-form-item>

      <el-form-item label="取值">
        <el-input
          v-model="form.dictCode"
          :disabled="isEditing"
          maxlength="64"
          placeholder="业务表里存的原值，如「高危」"
        />
        <div class="hint">
          {{ isEditing ? '取值已被业务数据引用，不允许修改' : '同一类型下不能重复；保存后不可修改' }}
        </div>
      </el-form-item>

      <el-form-item label="显示名称">
        <el-input v-model="form.dictLabel" maxlength="64" placeholder="界面上展示的文字" />
      </el-form-item>

      <el-form-item label="排序号">
        <el-input-number v-model="form.sortNo" :min="0" :max="9999" :step="10" />
        <div class="hint">同类型内按此升序展示，默认排在末尾</div>
      </el-form-item>

      <el-form-item label="状态">
        <el-switch v-model="form.status" :active-value="1" :inactive-value="0" />
        <span class="hint" style="margin-left: 8px">停用后不再出现在下拉框</span>
      </el-form-item>

      <el-form-item label="备注">
        <el-input
          v-model="form.remark"
          type="textarea"
          :rows="3"
          maxlength="200"
          show-word-limit
          placeholder="这个取值的口径说明，如「超过 14 天未随访」"
        />
      </el-form-item>
    </el-form>

    <template #footer>
      <div style="display: flex; justify-content: flex-end; gap: 8px">
        <el-button @click="drawerVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submit">保存</el-button>
      </div>
    </template>
  </el-drawer>
</template>

<style scoped>
.dict-tabs {
  padding: 4px var(--sp-4) 0;
  border-bottom: 1px solid var(--c-border);
}
.dict-tabs :deep(.el-tabs__header) {
  margin-bottom: 0;
}
.hint {
  font-size: 12px;
  color: var(--c-text-3);
  line-height: 1.5;
  margin-top: 2px;
}
</style>
