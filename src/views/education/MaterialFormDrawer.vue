<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { createMaterialApi, updateMaterialApi } from '@/api/edu'
import { listDiseasesApi } from '@/api/meta'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  /** 编辑时传入资料对象，为空则视为新建 */
  material: { type: Object, default: null }
})
const emit = defineEmits(['update:modelValue', 'saved'])

const visible = computed({
  get: () => props.modelValue,
  set: (v) => emit('update:modelValue', v)
})

const isEdit = computed(() => Boolean(props.material?.id))
const saving = ref(false)
const diseases = ref([])

const emptyForm = () => ({
  title: '',
  diseaseId: null,
  materialType: '图文',
  readLevel: '基础',
  content: ''
})

const form = reactive(emptyForm())

const rules = {
  title: [
    { required: true, message: '请输入资料标题', trigger: 'blur' },
    { max: 64, message: '标题不能超过 64 个字符', trigger: 'blur' }
  ],
  diseaseId: [{ required: true, message: '请选择适用病种', trigger: 'change' }],
  materialType: [{ required: true, message: '请选择资料类型', trigger: 'change' }],
  readLevel: [{ required: true, message: '请选择阅读难度', trigger: 'change' }]
}

const contentHint = {
  图文: '填写正文，支持分段文字说明',
  音频: '填写音频文稿或资源链接说明',
  问答: '按「问：… 答：…」格式整理常见问答'
}

watch(visible, (open) => {
  if (!open) return
  Object.assign(form, emptyForm())
  if (props.material) {
    form.title = props.material.title
    form.diseaseId = props.material.diseaseId
    form.materialType = props.material.materialType
    form.readLevel = props.material.readLevel
    form.content = props.material.content || ''
  }
  listDiseasesApi()
    .then((d) => (diseases.value = d || []))
    .catch(() => (diseases.value = []))
})

async function submit() {
  if (!form.title.trim()) {
    ElMessage.warning('请输入资料标题')
    return
  }
  if (!form.diseaseId) {
    ElMessage.warning('请选择适用病种')
    return
  }
  saving.value = true
  try {
    const payload = {
      title: form.title.trim(),
      diseaseId: form.diseaseId,
      materialType: form.materialType,
      readLevel: form.readLevel,
      content: form.content || null
    }
    const data = isEdit.value
      ? await updateMaterialApi(props.material.id, payload)
      : await createMaterialApi(payload)
    ElMessage.success(isEdit.value ? '资料已保存' : '资料已存为草稿')
    visible.value = false
    emit('saved', data)
  } catch (e) {
    // 错误提示由 axios 拦截器统一处理
  } finally {
    saving.value = false
  }
}

function close() {
  visible.value = false
}
</script>

<template>
  <el-drawer v-model="visible" :title="isEdit ? '编辑资料' : '新建资料'" size="560px" :close-on-click-modal="false">
    <el-form :model="form" :rules="rules" label-width="96px" label-position="right">
      <el-form-item label="标题" prop="title">
        <el-input v-model="form.title" maxlength="64" show-word-limit placeholder="如：高血压患者如何正确测量血压" />
      </el-form-item>

      <el-form-item label="适用病种" prop="diseaseId">
        <el-select v-model="form.diseaseId" placeholder="请选择" style="width: 100%">
          <el-option v-for="d in diseases" :key="d.id" :label="d.diseaseName" :value="d.id" />
        </el-select>
        <div class="hint">推送时将按此病种筛选在管患者（F7-03）</div>
      </el-form-item>

      <el-form-item label="资料类型" prop="materialType">
        <el-radio-group v-model="form.materialType">
          <el-radio value="图文">图文</el-radio>
          <el-radio value="音频">音频</el-radio>
          <el-radio value="问答">问答</el-radio>
        </el-radio-group>
      </el-form-item>

      <el-form-item label="阅读难度" prop="readLevel">
        <el-radio-group v-model="form.readLevel">
          <el-radio value="基础">基础</el-radio>
          <el-radio value="进阶">进阶</el-radio>
        </el-radio-group>
      </el-form-item>

      <el-form-item label="内容" prop="content">
        <el-input
          v-model="form.content"
          type="textarea"
          :rows="10"
          maxlength="20000"
          show-word-limit
          placeholder="请输入资料内容"
        />
        <div class="hint">{{ contentHint[form.materialType] }}</div>
      </el-form-item>
    </el-form>

    <template #footer>
      <div style="display: flex; justify-content: flex-end; gap: 8px">
        <el-button @click="close">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submit">
          {{ isEdit ? '保存修改' : '保存为草稿' }}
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
