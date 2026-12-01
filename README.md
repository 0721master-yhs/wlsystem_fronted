# med-frontend · 慢病管理与随访平台前端

Vue 3 + Vite + Element Plus + Pinia，已完成登录、布局骨架、请求封装与代理配置。
样式令牌与组件沿用课程资料里的 `prototype/` 原型（该目录不随本仓库提交），保证 5 个人各自开发的页面风格统一。

## 环境要求

| 工具 | 版本 |
|---|---|
| Node.js | 18.18+（推荐 20 LTS） |
| 包管理器 | npm 9+（Node 自带）；也可用 pnpm 9+ |

## 快速开始

```bash
# 0. 先启动后端（见 med-backend：docker compose up -d && mvn spring-boot:run）

npm install
npm run dev           # 打开 http://localhost:5173
```

> 用 pnpm（10/11）时需先执行 `pnpm approve-builds` 并允许 `esbuild`、`vue-demi` 的构建脚本，
> 否则会报 `ERR_PNPM_IGNORED_BUILDS`；npm 无此问题。

默认演示账号：`admin / 123456`（后端首次启动自动创建）。

`npm run dev` 时 `/api` 会被代理到 `VITE_PROXY_TARGET`（默认 http://localhost:8080），
所以前后端分端口也不用配跨域。

## 目录结构

```
src/
├─ main.js                 入口：Element Plus、Pinia、Router、全局样式
├─ App.vue                 根组件（只放 router-view）
├─ router/index.js         路由与登录守卫（未登录跳 /login）
├─ layout/AppLayout.vue    顶栏 + 侧边栏 + 内容区（对应原型骨架）
├─ views/
│   ├─ LoginView.vue       登录页
│   ├─ DashboardView.vue   随访工作台骨架
│   └─ NotFoundView.vue    404
├─ stores/user.js          登录态（token + 用户信息）
├─ api/                    接口封装（auth.js、health.js）
├─ utils/
│   ├─ request.js          axios 实例：带 token、统一解包 {code,message,data}、401 跳登录
│   └─ auth.js             token 读写
└─ styles/
    ├─ ui.css              设计令牌与组件（与 prototype 完全一致，唯一样式来源）
    └─ element.css         Element Plus 主题覆盖
```

## 环境变量

| 变量 | 开发默认 | 说明 |
|---|---|---|
| `VITE_APP_TITLE` | 慢病管理与随访平台 | 页面标题 |
| `VITE_API_BASE_URL` | `/api` | 请求前缀；生产由 Nginx 反代 |
| `VITE_PROXY_TARGET` | http://localhost:8080 | 仅开发环境的代理目标 |

需要个人化配置时新建 `.env.local`（已在 .gitignore 中忽略）。

## 接口约定

后端统一返回：

```json
{ "code": 0, "message": "成功", "data": {} }
```

`request.js` 已把 `code === 0` 的 `data` 直接返回，业务里这样用：

```js
import request from '@/utils/request'

export function listPatients(params) {
  return request.get('/patients', { params })   // 返回值即 data
}
```

新增模块步骤：

1. `src/views/<模块>/` 建页面（布局与类名参照原型对应页面）；
2. `src/router/index.js` 的 `children` 里注册路由与 `meta.title`；
3. `src/api/<模块>.js` 写接口函数，统一走 `request`；
4. 样式只改 `styles/ui.css` 里的变量或复用已有类，避免各写一套。

## 构建与部署

```bash
npm run build         # 产物在 dist/
npm run preview       # 本地预览构建结果
```

部署到 Nginx 时：

- 静态资源指向 `dist/`，`try_files $uri $uri/ /index.html;` 支持 history 路由；
- `/api` 反向代理到后端服务（如 `proxy_pass http://127.0.0.1:8080;`）。

## 团队

| 姓名 | 角色 | GitHub |
|---|---|---|
| 雍华松 | 项目经理 / CCB 主席（后端，仓库所有者） | [@0721master-yhs](https://github.com/0721master-yhs) |
| 黄德亮 | 系统分析师（后端，随访执行 / 用药管理） | [@xxiaoshuaii](https://github.com/xxiaoshuaii) |
| 唐鑫 | 软件工程师（全栈，指标记录 / 预警干预） | [@sing799](https://github.com/sing799) |
| 杨涛 | 测试工程师（前端，健康教育 / 前端公共层 / 测试） | [@1saber1111](https://github.com/1saber1111) |
| 蒋齐洋 | 配置管理员（后端，公共基础 / 配置部署） | [@yangwenli291](https://github.com/yangwenli291) |

分支约定：`main` 只放可演示版本（已加保护，必须走 PR），日常开发在 `dev`，个人用 `feature/Fx-xx-名称`。

## 常见问题

- **登录报“网络异常”**：后端没起或端口不是 8080，检查 `.env.local` 里的 `VITE_PROXY_TARGET`。
- **接口 401**：token 过期（默认 2 小时），重新登录；或清掉 localStorage 的 `med_token`。
- **样式和我写的不一致**：确认页面用了 `ui.css` 的类，不要新增独立配色。
- **Node 版本报错**：`node -v` 需 ≥ 18.18，建议用 nvm 切到 20。
