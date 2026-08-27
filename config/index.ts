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
    compiler: 'webpack5',
    cache: { enable: false },
    plugins: [],
    mini: {}
  }
  return merge({}, baseConfig, mode === 'development' ? {} : {})
})
