/**
 * 前端公共层 mock（集中文件）
 *
 * 背景：蒋齐洋的登录 / 权限接口未就绪，角色与权限先在前端写死。
 * 约定：
 *  1. 所有 mock 数据与模拟逻辑只允许放本文件，禁止散落到页面或工具里；
 *  2. 接口就绪后把 USE_AUTH_MOCK 改为 false（或删除各处分支），前端代码无需再动；
 *  3. 权限串口径为「模块:动作」，如 edu:push、patient:edit，'*' 表示全部权限。
 */

export const USE_AUTH_MOCK = false

export const ROLE = {
  ADMIN: 'admin',
  DOCTOR: 'doctor',
  NURSE: 'nurse',
  PH: 'ph'
}

export const ROLE_LABELS = {
  admin: '管理员',
  doctor: '家庭医生',
  nurse: '护士',
  ph: '公卫'
}

/**
 * 各角色权限字典（demo 口径，待与蒋齐洋的后端权限字典对齐）。
 * 同时作为 stores/user.js 的兜底映射：后端 UserVO 暂无 permissions 字段时按角色取此表（bug 002）。
 */
export const ROLE_PERMS = {
  admin: ['*'],
  doctor: [
    'patient:view', 'patient:edit', 'patient:layer',
    'patient:import', 'patient:export',
    'patient:family:edit', 'patient:grant',
    'plan:view', 'plan:edit', 'plan:generate', 'followup:lost:manage',
    'task:view', 'task:exec',
    'metric:view', 'metric:edit',
    'medication:view', 'medication:edit',
    'alert:view', 'alert:handle',
    'edu:view', 'edu:push', 'edu:audit',
    'board:view'
  ],
  nurse: [
    'patient:view',
    'task:view', 'task:exec',
    'metric:view', 'metric:edit',
    'medication:view', 'medication:edit',
    'alert:view',
    'edu:view', 'edu:push',
    'board:view'
  ],
  ph: [
    'patient:view', 'patient:edit', 'patient:import', 'patient:export',
    'patient:family:edit',
    'plan:generate', 'followup:spec:edit', 'followup:lost:manage',
    'disease:edit', 'alert:rule:edit',
    'task:view',
    'metric:view', 'metric:edit',
    'alert:view',
    'edu:view', 'edu:push', 'edu:material:edit',
    'board:view'
  ]
}

/** 演示账号（密码统一 123456，与资料包 README 口径一致） */
export const MOCK_USERS = [
  { username: 'admin', password: '123456', name: '雍华松', role: ROLE.ADMIN, permissions: ROLE_PERMS.admin },
  { username: 'jiangqiyang', password: '123456', name: '蒋齐洋', role: ROLE.ADMIN, permissions: ROLE_PERMS.admin },
  { username: 'huangdeliang', password: '123456', name: '黄德亮', role: ROLE.DOCTOR, permissions: ROLE_PERMS.doctor },
  { username: 'tangxin', password: '123456', name: '唐鑫', role: ROLE.NURSE, permissions: ROLE_PERMS.nurse },
  { username: 'yangtao', password: '123456', name: '杨涛', role: ROLE.NURSE, permissions: ROLE_PERMS.nurse },
  // 公卫（PH）演示账号，供 mock 模式验证 bug 003；真实模式走后端 PH 账号
  { username: 'ph', password: '123456', name: '公卫演示', role: ROLE.PH, permissions: ROLE_PERMS.ph }
]

function toUser(record) {
  return {
    username: record.username,
    name: record.name,
    role: record.role,
    roleName: ROLE_LABELS[record.role] || record.role,
    permissions: record.permissions
  }
}

/** 模拟登录：成功返回 { token, tokenType, expiresIn, user }，失败 reject */
export function mockLogin({ username, password } = {}) {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      const record = MOCK_USERS.find((u) => u.username === username)
      if (!record || record.password !== password) {
        reject(new Error('账号或密码错误'))
        return
      }
      // token 里编码用户名，便于 mockMe 反解；真实接口就绪后此处整体替换
      const token = `mock.${btoa(record.username)}.${Date.now()}`
      resolve({ token, tokenType: 'Bearer', expiresIn: 86400, user: toUser(record) })
    }, 200)
  })
}

/** 模拟获取当前用户：按 token 反解用户名 */
export function mockMe(token = '') {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      const parts = token.split('.')
      if (parts[0] !== 'mock' || parts.length < 2) {
        reject(new Error('登录状态无效'))
        return
      }
      const record = MOCK_USERS.find((u) => u.username === atob(parts[1]))
      if (!record) {
        reject(new Error('登录状态无效'))
        return
      }
      resolve(toUser(record))
    }, 150)
  })
}

/** 模拟退出 */
export function mockLogout() {
  return Promise.resolve(true)
}

/**
 * 权限判断（供 v-perm 指令与路由守卫使用）
 * @param {string[]} permissions 当前用户权限串列表
 * @param {string|string[]} required 单个权限串或权限串数组（满足其一即通过）
 */
export function hasPermission(permissions, required) {
  if (!Array.isArray(permissions) || permissions.length === 0) return false
  const list = Array.isArray(required) ? required : [required]
  if (list.length === 0) return true
  return list.some(
    (p) => permissions.includes('*') || permissions.includes(p)
  )
}
