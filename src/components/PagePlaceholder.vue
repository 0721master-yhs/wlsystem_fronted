<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import EmptyState from '@/components/EmptyState.vue'

/**
 * 模块占位页：尚未开发的路由先挂本组件，
 * 各模块负责人交付页面后在 router/index.js 里替换 component 即可。
 */
const route = useRoute()
const title = computed(() => route.meta.title || '页面')
</script>

<template>
  <div class="page-head">
    <div>
      <div class="crumb">首页 / {{ title }}</div>
      <h1>{{ title }}</h1>
      <div class="sub">该模块页面正在开发中，交付后自动替换本占位页。</div>
    </div>
  </div>

  <div class="card">
    <div class="card-body">
      <EmptyState
        type="no-data"
        :description="`「${title}」页面开发中，可先参照 prototype 原型对齐交互`"
      >
        <span class="hint">路由已就绪，业务组件请挂载到 router 对应条目</span>
      </EmptyState>
    </div>
  </div>
</template>
