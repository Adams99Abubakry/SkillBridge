import { createHash } from 'node:crypto'
import { defineConfig } from '@playwright/test'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const data=process.env.SKILLBRIDGE_TEST_DATA || mkdtempSync(join(tmpdir(),'skillbridge-test-'))
process.env.SKILLBRIDGE_TEST_DATA=data
export default defineConfig({
 testDir:'./tests',
 workers:1,
 timeout:90000,
 use:{baseURL:'http://127.0.0.1:3010',launchOptions:{executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'},trace:'retain-on-failure'},
 webServer:{command:'npm run dev -- --hostname 127.0.0.1 --port 3010',url:'http://127.0.0.1:3010',env:{SKILLBRIDGE_DATA_DIR:data,SKILLBRIDGE_DIST_DIR:'.next-test',ADMIN_INVITE_EMAIL:'owner-fixture@skillbridge.test',ADMIN_INVITE_HASH:createHash('sha256').update('A'.repeat(43)).digest('hex'),ADMIN_INVITE_EXPIRES:String(Date.now()+3600000)},timeout:120000},
})
