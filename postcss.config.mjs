/** @type {import('postcss-load-config').Config} */
const config = {
  plugins: {
    './scripts/postcss-japanese-font.cjs': {},
    tailwindcss: {},
  },
};

export default config;
