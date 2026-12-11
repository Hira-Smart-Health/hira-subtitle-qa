import { defineConfig } from 'vite'

export default defineConfig(({ command }) => ({
  base: './',
  build: {
    // Inline all subsets so imported characters cannot trigger a font request.
    assetsInlineLimit: (path) => path.endsWith('.woff2') ? true : undefined,
  },
  plugins: command === 'build' ? [{
    name: 'production-content-security-policy',
    transformIndexHtml: {
      order: 'pre',
      handler: () => [{
        tag: 'meta',
        attrs: {
          'http-equiv': 'Content-Security-Policy',
          content: [
            "default-src 'none'",
            "script-src 'self'",
            "style-src 'self'",
            'font-src data:',
            "img-src 'self'",
            "connect-src 'none'",
            "base-uri 'none'",
            "form-action 'none'",
          ].join('; '),
        },
        injectTo: 'head-prepend',
      }],
    },
  }] : [],
}))
