// tailwind.config.js
/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,ts,jsx,tsx}', // Scans all files in 'app' folder (for App Router)
    './pages/**/*.{js,ts,jsx,tsx}', // Scans files in 'pages' folder (if you use Pages Router)
    './components/**/*.{js,ts,jsx,tsx}', // Scans files in 'components' folder
    // Also ensure it covers your specific files like in src/styles if they have @apply directives
    './src/**/*.{js,ts,jsx,tsx}', // ⭐ IMPORTANT: Ensure this line covers your src folder ⭐
  ],
  theme: {
    extend: {},
  },
  plugins: [],
}
