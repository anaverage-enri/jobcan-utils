import { defineConfig } from 'wxt'
import { description } from './package.json'

export default defineConfig({
  srcDir: 'src',
  imports: false,
  manifest: ({ browser }) => ({
    name: 'Jobcan Utils',
    description,
    permissions: ['storage'],
    action: { default_title: 'Open Jobcan attendance' },
    homepage_url: 'https://github.com/anaverage-enri/jobcan-utils',
    ...(browser === 'firefox' && {
      browser_specific_settings: {
        gecko: {
          id: 'jobcan-utils@anaverage-enri',
          strict_min_version: '142.0',
          data_collection_permissions: { required: ['none'] },
        },
      },
    }),
  }),
})
