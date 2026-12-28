import { defineContentScript } from 'wxt/utils/define-content-script'

export default defineContentScript({
  matches: ['https://ssl.jobcan.jp/employee/attendance/edit*'],
  main() {},
})
