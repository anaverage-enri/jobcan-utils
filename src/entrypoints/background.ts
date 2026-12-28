import { browser } from 'wxt/browser'
import { defineBackground } from 'wxt/utils/define-background'

const ATTENDANCE_PAGE = 'https://ssl.jobcan.jp/employee/attendance/edit'

/** The panel lives on the page itself, so the toolbar icon is a shortcut to that page. */
export default defineBackground(() => {
  // Firefox runs the Manifest V2 build, where the toolbar button goes by its older name.
  const toolbarButton = browser.action ?? browser.browserAction

  toolbarButton.onClicked.addListener(() => {
    void browser.tabs.create({ url: ATTENDANCE_PAGE })
  })
})
