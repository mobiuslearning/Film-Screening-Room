import { defineConfig } from 'astro/config'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  vite: {
    plugins: [tailwindcss()],
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              { name: 'three-core', test: /three\.core\.js$/ },
              { name: 'three-webgl', test: /three\.module\.js$/ },
            ],
          },
        },
      },
    },
  },
  devToolbar: { enabled: false },
})
