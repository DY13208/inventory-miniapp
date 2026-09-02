import { defineConfig, type UserConfigExport } from '@tarojs/cli'

export default defineConfig(async (merge, { command, mode }) => {
  const baseConfig: UserConfigExport = {
    projectName: 'inventory-miniapp',
    date: '2026-08-19',
    designWidth: 750,
    deviceRatio: { 750: 1 },
    sourceRoot: 'src',
    outputRoot: 'dist',
    framework: 'react',
    compiler: {
      type: 'webpack5',
      prebundle: { enable: false }
    },
    cache: { enable: false },
    plugins: [],
    mini: {}
  }
  return merge({}, baseConfig, mode === 'development' ? {} : {})
})
