const serverUrl = process.env.FORMEASE_SERVER_URL?.trim().replace(/\/+$/, '')

const config = {
  appId: 'com.formeaseai.app',
  appName: 'FormEase AI',
  webDir: 'dist',
  android: {
    allowMixedContent: true,
  },
  ...(serverUrl ? { server: { url: serverUrl } } : {}),
}

export default config
