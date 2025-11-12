import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: path.resolve(__dirname, 'dist/webview'), // Use absolute path
    rollupOptions: {
      input: path.resolve(__dirname, 'src/react-ui/index.html'),
      output: {
        entryFileNames: 'index.js',
        assetFileNames: 'index.css',
      },
    },
  },
  root: path.resolve(__dirname, 'src/react-ui'),
});

