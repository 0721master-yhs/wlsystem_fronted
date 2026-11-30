<script setup>
import { useRouter } from 'vue-router'
const router = useRouter()
</script>

<template>
  <div class="login-page">
    <div class="card" style="width: 420px">
      <div class="card-body" style="text-align: center">
        <h1 style="font-size: 44px; margin-bottom: 8px">404</h1>
        <p class="hint">页面不存在，可能尚未开发</p>
        <el-button type="primary" @click="router.replace('/dashboard')">返回工作台</el-button>
      </div>
    </div>
  </div>
</template>
