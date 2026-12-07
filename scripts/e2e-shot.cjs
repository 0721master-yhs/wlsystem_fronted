/**
 * 端到端截图脚本（本地验证用，不随应用打包）：
 *   1. 打开登录页（走页面自身的登录逻辑）
 *   2. 用后端真实接口换取 JWT 写入 localStorage（绕开公共层的登录 mock）
 *   3. 进入健康档案列表 / 患者详情，截图，并收集控制台错误
 *
 * 用法：node scripts/e2e-shot.cjs [输出目录] [patientId]
 * 依赖：npm i --no-save puppeteer-core（不写入 package.json）
 */
const path = require('path')
const fs = require('fs')

const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const BASE = process.env.E2E_BASE || 'http://127.0.0.1:5173'
const API = process.env.E2E_API || 'http://127.0.0.1:8080'
const OUT = process.argv[2] || 'C:\\temp\\med'
const PATIENT_ID = process.argv[3] || ''

async function realToken() {
  const res = await fetch(`${API}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: '123456' })
  })
  const json = await res.json()
  if (!json || json.code !== 0) throw new Error('后端登录失败: ' + JSON.stringify(json))
  return json.data.token
}

async function main() {
  const puppeteer = require('puppeteer-core')
  fs.mkdirSync(OUT, { recursive: true })

  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu']
  })
  const page = await browser.newPage()
  await page.setViewport({ width: 1400, height: 1200 })

  const errors = []
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))

  await page.goto(`${BASE}/login`, { waitUntil: 'networkidle2' })
  const token = await realToken()
  await page.evaluate((t) => localStorage.setItem('med_token', t), token)
  console.log('已写入真实 JWT（长度 ' + token.length + '）')

  await page.goto(`${BASE}/patients`, { waitUntil: 'networkidle2' })
  await page.waitForSelector('table.table tbody tr', { timeout: 20000 })
  await new Promise((r) => setTimeout(r, 800))
  await page.screenshot({ path: path.join(OUT, 'e2e-list.png') })
  console.log('列表截图完成:', path.join(OUT, 'e2e-list.png'))

  const url = PATIENT_ID ? `${BASE}/patients?detail=${PATIENT_ID}` : `${BASE}/patients`
  await page.goto(url, { waitUntil: 'networkidle2' })
  await page.waitForSelector('.el-drawer', { timeout: 20000 })
  await new Promise((r) => setTimeout(r, 2000))
  await page.screenshot({ path: path.join(OUT, 'e2e-detail.png') })
  console.log('详情抽屉截图完成:', path.join(OUT, 'e2e-detail.png'))

  const sections = await page.evaluate(() => {
    const heads = Array.from(document.querySelectorAll('.el-drawer .section-head h4')).map((h) => h.textContent.trim())
    return heads
  })
  console.log('详情抽屉包含区块:', JSON.stringify(sections))
  console.log('控制台错误数:', errors.length)
  errors.slice(0, 8).forEach((e) => console.log('  -', e))

  await browser.close()
}

main().catch((e) => { console.error('E2E 失败:', e.message); process.exit(1) })
