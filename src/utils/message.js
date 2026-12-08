import { ElMessage, ElMessageBox } from 'element-plus'

/**
 * 统一提示入口：全站的成功 / 失败 / 警告提示与确认框都从这里走，
 * 禁止在页面里直接使用 window.alert / window.confirm。
 *
 * 用法：
 *   import { message } from '@/utils/message'
 *   message.success('保存成功')
 *   message.error('保存失败')
 *   if (await message.confirm('确认删除该资料？')) { ... }
 */
function show(type, text) {
  return ElMessage({ type, message: text, duration: 2200, grouping: true })
}

export const message = {
  success: (text) => show('success', text),
  error: (text) => show('error', text),
  warning: (text) => show('warning', text),
  info: (text) => show('info', text),

  /** 确认框：确定返回 true，取消返回 false */
  async confirm(text, title = '确认操作') {
    try {
      await ElMessageBox.confirm(text, title, {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning'
      })
      return true
    } catch (e) {
      return false
    }
  }
}
