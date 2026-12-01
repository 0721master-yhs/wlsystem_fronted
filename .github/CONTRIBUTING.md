# 参与开发（组员必读）

本项目采用 **fork + Pull Request** 流程：主仓库只由组长合并，组员在自己的 fork 上开发。

## 1. 一次性准备

```bash
# 1) 浏览器打开主仓库，点右上角 Fork
#    https://github.com/0721master-yhs/wlsystem
# 2) 克隆你自己的 fork
git clone https://github.com/<你的用户名>/wlsystem.git med-backend
cd med-backend
# 3) 加上游（主仓库），只用于同步
git remote add upstream https://github.com/0721master-yhs/wlsystem.git
git switch -c dev upstream/dev && git push -u origin dev
```

## 2. 每轮开发

```bash
git fetch upstream && git switch dev && git merge --ff-only upstream/dev && git push origin dev
git switch -c feature/F1-01-建档
# ……写代码……
git add . && git commit -m "feat(F1-01): 增加患者建档接口"
git push -u origin feature/F1-01-建档
```

然后在 GitHub 上发起 PR：**base = 主仓库 dev**，head = 你的 feature 分支。

## 3. 规范

- 提交信息：`feat(F1-01): 做了什么` / `fix(F3-05): 修了什么`
- 一次提交只做一件事，不混入格式化与无关改动
- 提 PR 前本地必须通过：后端 `mvn package`，前端 `npm run build`
- 不提交 `.env`、密钥、数据库导出文件；不提交 `target/`、`node_modules/`、`dist/`
- PR 至少 1 人评审，合并后删除自己的 feature 分支

## 4. 分支

| 分支 | 用途 |
|---|---|
| `main` | 可演示的稳定版本，已加保护，只能通过 PR 合入 |
| `dev` | 集成分支，PR 的目标分支 |
| `feature/Fx-xx-名称` | 个人开发分支 |

## 5. 遇到问题

- `Permission denied`：你在往主仓库推，改成推 `origin`（你的 fork）
- `Failed to connect to 127.0.0.1 port 7897`：本机 git 代理失效，命令加 `-c http.proxy=` 或 `git config --global --unset http.proxy`
- `SSL certificate problem`：`git config --global http.sslBackend schannel`
- 详细步骤见资料包《03_提交代码说明.docx》
