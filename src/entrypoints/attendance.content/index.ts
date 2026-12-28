import { createShadowRootUi } from 'wxt/utils/content-script-ui/shadow-root'
import { defineContentScript } from 'wxt/utils/define-content-script'
import { announceUnsavedTimes, createFiller } from '@/lib/fill'
import { savedSettings } from '@/lib/settings'
import { mountPanel } from './panel'
import css from './style.css?inline'

export default defineContentScript({
  matches: ['https://ssl.jobcan.jp/employee/attendance/edit*'],

  async main(ctx) {
    await pageLoaded()

    const form = document.querySelector('form[name="edit1"]')
    if (!form) return

    const unsavedDays = announceUnsavedTimes(document)
    const settings = await savedSettings.getValue()
    const ui = await createShadowRootUi(ctx, {
      name: 'jobcan-utils-panel',
      css,
      position: 'inline',
      anchor: form,
      append: 'before',
      onMount: (container) =>
        mountPanel(container, createFiller(document), settings, savedSettings.setValue, unsavedDays),
    })
    ui.mount()
  },
})

/**
 * Waits until the page's own `load` handlers have run, because Jobcan's clears every "changed" mark.
 *
 * Firefox often starts this script when the page already says "complete" but those handlers are still to come.
 * They run in the same turn, so waiting for the next one is enough.
 */
async function pageLoaded(): Promise<void> {
  if (document.readyState !== 'complete') {
    await new Promise((resolve) => window.addEventListener('load', resolve, { once: true }))
  }
  await new Promise((resolve) => setTimeout(resolve))
}
