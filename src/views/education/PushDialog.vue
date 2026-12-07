<script setup>
import { computed, ref, watch } from 'vue'
import { message } from '@/utils/message'
import EmptyState from '@/components/EmptyState.vue'
import { previewPushApi, pushMaterialApi } from '@/api/edu'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  /** 要推送的资料行（须为已发布） */
  material: { type: Object, default: null }
})
const emit = defineEmits(['update:modelValue', 'pushed'])

const visible = computed({
  get: () => props.modelValue,
  set: (v) => emit('update:modelValue', v)
})

const loading = ref(false)
const pushing = ref(false)
const preview = ref(null)

const recipients = computed(() => preview.value?.recipients || [])
const hasRecipients = computed(() => recipients.value.length > 0)

watch(visible, async (open) => {
  if (!open) return
  preview.value = null
  loading.value = true
  try {
    preview.value = await previewPushApi(props.material.id)
  } catch (e) {
    preview.value = null
  } finally {
    loading.value = false
  }
})

async function confirmPush() {
  if (!hasRecipients.value) return
  pushing.value = true
  try {
    const result = await pushMaterialApi({ materialId: props.material.id })
    if (!result.pushId || result.total === 0) {
      // TC-F7-06：空推送不产生记录
      message.info('无符合条件的接收人')
    } else {
      message.success(`已推送至 ${result.total} 名在管患者`)
    }
    visible.value = false
    emit('pushed', result)
  } catch (e) {
    // 错误提示由 axios 拦截器统一处理
  } finally {
    pushing.value = false
  }
}

function close() {
  visible.value = false
}
</script>

<template>
  <el-dialog v-model="visible" :title="`推送：${material?.title || ''}`" width="520px">
    <div class="push-meta" v-if="material">
      <span>{{ material.diseaseName }}</span>
      <span class="hint">接收人 = 该病种在管患者</span>
    </div>

    <div v-if="loading" class="push-loading">接收人加载中…</div>

    <template v-else-if="preview">
      <EmptyState
        v-if="!hasRecipients"
        type="no-search"
        description="无符合条件的接收人"
      />
      <template v-else>
        <div class="push-count">
          共 <b>{{ recipients.length }}</b> 名接收人
        </div>
        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr><th>姓名</th><th>档案号</th></tr>
            </thead>
            <tbody>
              <tr v-for="r in recipients" :key="r.patientId">
                <td><b>{{ r.name }}</b></td>
                <td class="num">{{ r.patientNo }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </template>

    <template #footer>
      <div style="display: flex; justify-content: flex-end; gap: 8px">
        <el-button @click="close">取消</el-button>
        <el-button
          type="primary"
          :loading="pushing"
          :disabled="loading || !hasRecipients"
          @click="confirmPush"
        >
          确认推送
        </el-button>
      </div>
    </template>
  </el-dialog>
</template>

<style scoped>
.push-meta {
  display: flex;
  align-items: center;
  gap: 10px;
  color: var(--c-text);
  font-size: 13.5px;
  margin-bottom: 12px;
}
.push-meta .hint {
  color: var(--c-text-3);
  font-size: 12px;
}
.push-loading {
  padding: 32px 0;
  text-align: center;
  color: var(--c-text-3);
}
.push-count {
  margin-bottom: 8px;
  color: var(--c-text-2);
  font-size: 13px;
}
</style>
