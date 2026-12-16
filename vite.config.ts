import { defineConfig } from 'vite';
import basicSsl from '@vitejs/plugin-basic-ssl';

// `base: './'` makes the build work from any folder or sub-path
// (Netlify Drop, Vercel, GitHub Pages project sites, a plain file server).
export default defineConfig(({ mode }) => ({
  base: './',
  // `npm run dev:https` serves over a self-signed cert so the microphone
  // works when you test on a phone over your local network.
  plugins: mode === 'https' ? [basicSsl()] : [],
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 900,
  },
}));
