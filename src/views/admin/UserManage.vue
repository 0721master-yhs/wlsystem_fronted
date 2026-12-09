<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  changeUserStatusApi,
  createUserApi,
  listUsersApi,
  resetUserPasswordApi,
  updateUserApi
} from '@/api/user'
import { useUserStore } from '@/stores/user'

const userStore = useUserStore()
const canEdit = computed(() => userStore.hasPerm('user:edit'))

const ROLE_OPTIONS = [
  { value: 'ADMIN', label: '管理员' },
  { value: 'DOCTOR', label: '家庭医生' },
  { value: 'NURSE', label: '护士' },
  { value: 'PH', label: '公卫人员' }
]

/** 团队目前固定三个，等团队与辖区表落地后改成接口取 */
const TEAM_OPTIONS = ['管理组', '二团队', '三团队']

const list = ref([])
const total = ref(0)
const loading = ref(false)
const page = ref(1)
const size = ref(20)

const filter = reactive({ keyword: '', roleCode: '', status: '' })

const drawerVisible = ref(false)
const editingId = ref(null)
const saving = ref(false)
const formRef = ref(null)

const form = reactive({
  username: '',
  realName: '',
  roleCode: 'DOCTOR',
  teamName: '三团队',
  password: ''
})

const isEditing = computed(() => editingId.value !== null)

const createRules = {
  username: [
    { required: true, message: '请输入登录账号', trigger: 'blur' },
    {
      pattern: /^[A-Za-z][A-Za-z0-9_]{2,19}$/,
      message: '字母开头，3~20 位字母、数字或下划线',
      trigger: 'blur'
    }
  ],
  realName: [{ required: true, message: '请输入姓名', trigger: 'blur' }],
  roleCode: [{ required: true, message: '请选择角色', trigger: 'change' }],
  password: [
    { required: true, message: '请设置初始密码', trigger: 'blur' },
    { min: 6, max: 32, message: '密码长度 6~32 位', trigger: 'blur' }
  ]
}

const editRules = {
  realName: [{ required: true, message: '请输入姓名', trigger: 'blur' }],
  roleCode: [{ required: true, message: '请选择角色', trigger: 'change' }]
}

const rules = computed(() => (isEditing.value ? editRules : createRules))

function roleLabel(code) {
  return ROLE_OPTIONS.find((r) => r.value === code)?.label || code
}

async function load() {
  loading.value = true
  try {
    const params = { page: page.value, size: size.value }
    if (filter.keyword.trim()) params.keyword = filter.keyword.trim()
    if (filter.roleCode) params.roleCode = filter.roleCode
    if (filter.status !== '') params.status = Number(filter.status)
    const data = await listUsersApi(params)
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
  page.value = 1
  load()
}

function resetFilter() {
  filter.keyword = ''
  filter.roleCode = ''
  filter.status = ''
  page.value = 1
  load()
}

function onPageChange(p) {
  page.value = p
  load()
}

function openCreate() {
  editingId.value = null
  Object.assign(form, {
    username: '',
    realName: '',
    roleCode: 'DOCTOR',
    teamName: '三团队',
    password: ''
  })
  drawerVisible.value = true
}

function openEdit(row) {
  editingId.value = row.id
  Object.assign(form, {
    username: row.username,
    realName: row.realName,
    roleCode: row.roleCode,
    teamName: row.teamName || (row.roleCode === 'ADMIN' ? '管理组' : ''),
    password: ''
  })
  drawerVisible.value = true
}

async function submit() {
  if (!formRef.value) return
  const ok = await formRef.value.validate().catch(() => false)
  if (!ok) return

  saving.value = true
  try {
    const payload = {
      realName: form.realName.trim(),
      roleCode: form.roleCode,
      teamName: form.teamName
    }
    if (isEditing.value) {
      await updateUserApi(editingId.value, payload)
      ElMessage.success('已保存')
    } else {
      await createUserApi({
        ...payload,
        username: form.username.trim(),
        password: form.password
      })
      ElMessage.success('已新建，初始密码请线下告知本人')
    }
    drawerVisible.value = false
    await load()
  } catch (e) {
    /* request.js 已弹出后端 message */
  } finally {
    saving.value = false
  }
}

async function toggleStatus(row) {
  const next = row.status === 1 ? 0 : 1
  const verb = next === 0 ? '停用' : '启用'
  try {
    await ElMessageBox.confirm(
      next === 0
        ? `停用后「${row.realName}」将无法登录，历史操作记录保留。确认停用？`
        : `确认启用「${row.realName}」？`,
      `${verb}用户`,
      { type: 'warning', confirmButtonText: `确认${verb}`, cancelButtonText: '取消' }
    )
  } catch (e) {
    return
  }
  try {
    await changeUserStatusApi(row.id, next)
    ElMessage.success(`已${verb}`)
    await load()
  } catch (e) {
    /* 后端会带出「不能停用自己」「不能停用最后一个管理员」的原话 */
  }
}

async function resetPassword(row) {
  let value
  try {
    const res = await ElMessageBox.prompt(
      `为「${row.realName}（${row.username}）」设置新密码，6~32 位。改完请线下告知本人。`,
      '重置密码',
      {
        type: 'warning',
        confirmButtonText: '确认重置',
        cancelButtonText: '取消',
        inputType: 'password',
        inputPlaceholder: '请输入新密码',
        inputValidator: (v) =>
          (v && v.length >= 6 && v.length <= 32) || '密码长度需在 6~32 之间'
      }
    )
    value = res.value
  } catch (e) {
    return
  }
  try {
    await resetUserPasswordApi(row.id, value)
    ElMessage.success('密码已重置，请告知本人')
  } catch (e) {
    /* 已提示 */
  }
}

onMounted(load)
</script>

<template>
  <div class="page-head">
    <div>
      <div class="crumb">系统设置 / 用户与角色</div>
      <h1>用户与角色</h1>
      <p class="sub">
        谁能登录、以什么角色登录都在这里维护。角色决定权限点，数据范围（辖区 / 团队）由后端按角色自动限定。
      </p>
    </div>
    <span class="spacer" />
    <p class="hint">账号是登录凭据，建好后不可改；密码只能重置。系统至少保留一个启用状态的管理员。</p>
  </div>

  <div class="card">
    <div class="filter">
      <div class="f">
        <label>账号 / 姓名</label>
        <input
          v-model="filter.keyword"
          class="input"
          placeholder="输入账号或姓名"
          @keyup.enter="search"
        />
      </div>
      <div class="f">
        <label>角色</label>
        <select v-model="filter.roleCode" class="select">
          <option value="">全部角色</option>
          <option v-for="r in ROLE_OPTIONS" :key="r.value" :value="r.value">{{ r.label }}</option>
        </select>
      </div>
      <div class="f">
        <label>状态</label>
        <select v-model="filter.status" class="select">
          <option value="">全部</option>
          <option value="1">启用</option>
          <option value="0">停用</option>
        </select>
      </div>
      <div class="spacer" />
      <button class="btn" @click="resetFilter">重置</button>
      <button class="btn btn-primary" @click="search">查询</button>
      <button v-if="canEdit" class="btn btn-primary" @click="openCreate">新建用户</button>
    </div>

    <div class="table-wrap">
      <table class="table">
        <thead>
          <tr>
            <th style="width: 140px">账号</th>
            <th style="width: 120px">姓名</th>
            <th style="width: 120px">角色</th>
            <th style="width: 120px">团队</th>
            <th style="width: 90px">状态</th>
            <th style="width: 170px">创建时间</th>
            <th style="width: 240px">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in list" :key="row.id">
            <td>{{ row.username }}</td>
            <td>{{ row.realName }}</td>
            <td><span class="tag tag-plain">{{ roleLabel(row.roleCode) }}</span></td>
            <td>{{ row.teamName || '—' }}</td>
            <td>
              <span class="tag" :class="row.status === 1 ? 'tag-low' : 'tag-plain'">
                {{ row.status === 1 ? '启用' : '停用' }}
              </span>
            </td>
            <td>{{ row.createdAt || '—' }}</td>
            <td>
              <template v-if="canEdit">
                <button class="btn btn-sm" @click="openEdit(row)">编辑</button>
                <button class="btn btn-sm" @click="resetPassword(row)">重置密码</button>
                <button
                  class="btn btn-sm"
                  :class="{ 'btn-danger': row.status === 1 }"
                  @click="toggleStatus(row)"
                >
                  {{ row.status === 1 ? '停用' : '启用' }}
                </button>
              </template>
              <span v-else class="hint">只读</span>
            </td>
          </tr>
          <tr v-if="loading">
            <td colspan="7"><div class="empty">加载中…</div></td>
          </tr>
          <tr v-else-if="list.length === 0">
            <td colspan="7"><div class="empty">没有符合条件的用户</div></td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="pager">
      <span>共 {{ total }} 个用户</span>
      <span class="spacer" />
      <el-pagination
        :current-page="page"
        :page-size="size"
        :total="total"
        layout="prev, pager, next"
        background
        @current-change="onPageChange"
      />
    </div>
  </div>

  <el-drawer v-model="drawerVisible" :title="isEditing ? '编辑用户' : '新建用户'" size="420px">
    <el-form ref="formRef" :model="form" :rules="rules" label-width="90px">
      <el-form-item label="登录账号" prop="username">
        <el-input v-model="form.username" :disabled="isEditing" placeholder="字母开头，如 wangwu" />
      </el-form-item>
      <el-form-item label="姓名" prop="realName">
        <el-input v-model="form.realName" placeholder="真实姓名" />
      </el-form-item>
      <el-form-item label="角色" prop="roleCode">
        <el-select v-model="form.roleCode" style="width: 100%">
          <el-option v-for="r in ROLE_OPTIONS" :key="r.value" :label="r.label" :value="r.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="团队">
        <el-select
          v-model="form.teamName"
          style="width: 100%"
          :disabled="form.roleCode === 'ADMIN'"
        >
          <el-option v-for="t in TEAM_OPTIONS" :key="t" :label="t" :value="t" />
        </el-select>
        <p class="hint">管理员不绑定团队；医生、护士、公卫必须选团队，数据范围按团队限定</p>
      </el-form-item>
      <el-form-item v-if="!isEditing" label="初始密码" prop="password">
        <el-input
          v-model="form.password"
          type="password"
          show-password
          placeholder="6~32 位，建好后请本人首次登录后自行修改"
        />
      </el-form-item>
    </el-form>
    <template #footer>
      <button class="btn" @click="drawerVisible = false">取消</button>
      <button class="btn btn-primary" :disabled="saving" @click="submit">
        {{ saving ? '保存中…' : '保存' }}
      </button>
    </template>
  </el-drawer>
</template>
