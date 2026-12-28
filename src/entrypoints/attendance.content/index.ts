import { createShadowRootUi } from 'wxt/utils/content-script-ui/shadow-root'
import { defineContentScript } from 'wxt/utils/define-content-script'
import { createFiller } from '@/lib/fill'
import { savedSettings } from '@/lib/settings'
import { mountPanel } from './panel'
import css from './style.css?inline'

export default defineContentScript({
  matches: ['https://ssl.jobcan.jp/employee/attendance/edit*'],

  async main(ctx) {
    await pageLoaded()

    const form = document.querySelector('form[name="edit1"]')
    if (!form) return

    const settings = await savedSettings.getValue()
    const ui = await createShadowRootUi(ctx, {
      name: 'jobcan-utils-panel',
      css,
      position: 'inline',
      anchor: form,
      append: 'before',
      onMount: (container) => mountPanel(container, createFiller(document), settings, savedSettings.setValue),
    })
    ui.mount()
  },
})

/** Jobcan clears its "changed" marks when the page finishes loading, so filling any earlier could go unnoticed. */
async function pageLoaded(): Promise<void> {
  if (document.readyState === 'complete') return
  await new Promise((resolve) => window.addEventListener('load', resolve, { once: true }))
}
