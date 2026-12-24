module.exports = {
  apps: [
    {
      name: "Markdown Bot",
      // pm2's `interpreter: "bun"` loads the script through require(); run bun as a plain command instead
      script: "bun",
      args: "src/index.ts",
      interpreter: "none",
      cwd: __dirname,
      restart_delay: 5000,
      time: true,
    },
  ],
};
