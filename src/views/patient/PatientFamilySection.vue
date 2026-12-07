<script setup>
import { onMounted, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { addFamilyApi, listFamiliesApi, removeFamilyApi, updateFamilyApi } from '@/api/patient'

const props = defineProps({
  patientId: { type: [Number, String], default: null }
})
const emit = defineEmits(['changed'])

const list = ref([])
const loading = ref(false)
const addVisible = ref(false)
const saving = ref(false)
const formRef = ref()
const form = ref({ name: '', relation: '子女', phone: '', isCaregiver: 0, authorized: 0, remark: '' })

const relationOptions = ['配偶', '子女', '父母', '其他']
const rules = {
  name: [
    { required: true, message: '请输入家属姓名', trigger: 'blur' },
    { max: 32, message: '姓名不能超过 32 个字符', trigger: 'blur' }
  ],
  relation: [{ required: true, message: '请选择关系', trigger: 'change' }],
  phone: [{ pattern: /^$|^1[3-9]\d{9}$/, message: '手机号格式不正确', trigger: 'blur' }]
}

async function load() {
  if (!props.patientId) return
  loading.value = true
  try {
    list.value = (await listFamiliesApi(props.patientId)) || []
  } catch (e) {
    list.value = []
  } finally {
    loading.value = false
  }
}

function openAdd() {
  form.value = { name: '', relation: '子女', phone: '', isCaregiver: 0, authorized: 0, remark: '' }
  addVisible.value = true
  formRef.value?.clearValidate?.()
}

async function submit() {
  if (!formRef.value) return
  await formRef.value.validate(async (valid) => {
    if (!valid) return
    saving.value = true
    try {
      list.value = await addFamilyApi(props.patientId, {
        name: form.value.name.trim(),
        relation: form.value.relation,
        phone: form.value.phone || null,
        isCaregiver: form.value.isCaregiver,
        authorized: form.value.authorized,
        remark: form.value.remark || null
      })
      ElMessage.success('家属已添加')
      addVisible.value = false
      emit('changed')
    } catch (e) {
      // 拦截器统一提示（如“主要照护人应同时授予接收提醒的权限”）
    } finally {
      saving.value = false
    }
  })
}

async function toggleAuthorized(row) {
  const next = row.authorized === 1 ? 0 : 1
  if (row.isCaregiver === 1 && next === 0) {
    ElMessage.warning('主要照护人必须保留接收提醒的权限，请先取消照护人身份')
    return
  }
  try {
    list.value = await updateFamilyApi(props.patientId, row.id, { authorized: next })
    ElMessage.success(next === 1 ? '已授权接收提醒' : '已取消授权')
    emit('changed')
  } catch (e) {
    // 拦截器已提示
  }
}

async function remove(row) {
  try {
    await ElMessageBox.confirm(`确定删除家属「${row.name}」吗？`, '删除家属', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消'
    })
  } catch (e) {
    return
  }
  try {
    list.value = await removeFamilyApi(props.patientId, row.id)
    ElMessage.success('已删除')
    emit('changed')
  } catch (e) {
    // 拦截器已提示
  }
}

watch(() => props.patientId, load)
onMounted(load)
</script>

<template>
  <div class="section-head">
    <h4>家庭成员 <span class="hint">（F1-04 授权后可接收提醒并代为反馈）</span></h4>
    <button class="btn btn-sm btn-primary" @click="openAdd">＋ 添加家属</button>
  </div>

  <div v-if="loading" class="hint">加载中…</div>
  <div v-else-if="list.length === 0" class="empty-block">
    尚未登记家属。登记并授权后，家属可接收服药/随访提醒并代为反馈测量结果。
  </div>
  <table v-else class="table">
    <thead>
      <tr>
        <th>姓名</th>
        <th>关系</th>
        <th>电话</th>
        <th>照护人</th>
        <th>接收提醒</th>
        <th>操作</th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="row in list" :key="row.id">
        <td><b>{{ row.name }}</b></td>
        <td>{{ row.relation }}</td>
        <td class="num">{{ row.phone || '—' }}</td>
        <td>
          <span v-if="row.isCaregiver === 1" class="tag tag-info"><span class="dot" />主要照护人</span>
          <span v-else class="hint">—</span>
        </td>
        <td>
          <span class="tag" :class="row.authorized === 1 ? 'tag-low' : 'tag-plain'">
            <span class="dot" />{{ row.authorized === 1 ? '已授权' : '未授权' }}
          </span>
        </td>
        <td class="actions">
          <a href="javascript:void(0)" @click="toggleAuthorized(row)">
            {{ row.authorized === 1 ? '取消授权' : '授权' }}
          </a>
          <a href="javascript:void(0)" @click="remove(row)">删除</a>
        </td>
      </tr>
    </tbody>
  </table>

  <el-dialog v-model="addVisible" title="添加家属" width="460px" :close-on-click-modal="false">
    <el-form ref="formRef" :model="form" :rules="rules" label-width="88px">
      <el-form-item label="姓名" prop="name">
        <el-input v-model="form.name" maxlength="32" show-word-limit placeholder="请输入家属姓名" />
      </el-form-item>
      <el-form-item label="关系" prop="relation">
        <el-select v-model="form.relation" style="width: 100%">
          <el-option v-for="r in relationOptions" :key="r" :label="r" :value="r" />
        </el-select>
      </el-form-item>
      <el-form-item label="手机号" prop="phone">
        <el-input v-model="form.phone" maxlength="11" placeholder="用于接收提醒，可不填" />
      </el-form-item>
      <el-form-item label="主要照护人">
        <el-switch v-model="form.isCaregiver" :active-value="1" :inactive-value="0" />
        <span class="hint" style="margin-left: 8px">设为照护人须同时授权</span>
      </el-form-item>
      <el-form-item label="接收提醒">
        <el-switch v-model="form.authorized" :active-value="1" :inactive-value="0" />
        <span class="hint" style="margin-left: 8px">授权后可接收提醒并代反馈测量结果</span>
      </el-form-item>
      <el-form-item label="备注">
        <el-input v-model="form.remark" maxlength="128" show-word-limit placeholder="如：同住，负责日常服药提醒" />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="addVisible = false">取消</el-button>
      <el-button type="primary" :loading="saving" @click="submit">保存</el-button>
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
