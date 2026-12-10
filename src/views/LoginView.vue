<script setup>
import { reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useUserStore } from '@/stores/user'

const router = useRouter()
const route = useRoute()
const userStore = useUserStore()

const formRef = ref()
const loading = ref(false)
const form = reactive({
  username: 'admin',
  password: '123456'
})

const rules = {
  username: [{ required: true, message: '请输入账号', trigger: 'blur' }],
  password: [
    { required: true, message: '请输入密码', trigger: 'blur' },
    { min: 6, max: 32, message: '密码长度需在 6～32 之间', trigger: 'blur' }
  ]
}

async function submit() {
  if (!formRef.value) return
  await formRef.value.validate(async (valid) => {
    if (!valid) return
    loading.value = true
    try {
      await userStore.login({ ...form })
      ElMessage.success('登录成功')
      const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/dashboard'
      router.replace(redirect)
    } catch (e) {
      // 错误提示已在 axios 拦截器统一处理
    } finally {
      loading.value = false
    }
  })
}
</script>

<template>
  <div class="login-page">
    <div class="login-wrap">
      <div class="login-card">
        <div class="brand" style="margin-bottom: 6px">
          <span class="logo">慢</span>慢病管理与随访平台
        </div>
        <p class="hint" style="margin: 0 0 20px">社区家庭医生团队 · 分层随访工作台</p>

        <el-form ref="formRef" :model="form" :rules="rules" label-position="top" @keyup.enter="submit">
          <el-form-item label="账号" prop="username">
            <el-input v-model="form.username" placeholder="登录账号" clearable />
          </el-form-item>
          <el-form-item label="密码" prop="password">
            <el-input v-model="form.password" type="password" show-password placeholder="请输入密码" />
          </el-form-item>
          <el-button type="primary" :loading="loading" style="width: 100%; height: 38px" @click="submit">
            登 录
          </el-button>
        </el-form>

        <p class="hint" style="text-align: center; margin-top: 14px">
          演示账号：admin / 123456
        </p>
      </div>
      <p class="hint" style="text-align: center">
        需先启动后端（默认 http://localhost:8080）
      </p>
    </div>
  </div>
</template>

<style scoped>
.login-page {
  min-height: 100vh;
  display: grid;
  place-items: center;
  background: radial-gradient(1200px 600px at 20% 0%, #e8f1fa 0%, #f4f6f9 55%, #eef3f8 100%);
}
.login-wrap {
  width: 400px;
}
.login-card {
  background: #fff;
  border: 1px solid var(--c-border);
  border-radius: 14px;
  box-shadow: 0 18px 50px rgba(16, 24, 40, 0.14);
  padding: 28px;
}
</style>
