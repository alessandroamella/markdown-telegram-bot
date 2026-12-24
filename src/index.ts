import { createBot } from "./bot";

const token = process.env.BOT_TOKEN;
const whitelist = new Set((process.env.WHITELIST ?? "").split(",").map(Number).filter(Boolean));

if (!token) throw new Error("BOT_TOKEN is missing: get one from @BotFather and put it in .env");
if (!whitelist.size) throw new Error("WHITELIST is missing: put the allowed user IDs in .env, separated by commas");

const bot = createBot(token, whitelist);
for (const signal of ["SIGINT", "SIGTERM"] as const) process.once(signal, () => void bot.stop());

await bot.api.setMyCommands([{ command: "help", description: "Supported Markdown" }]);
await bot.start({
  allowed_updates: ["message"],
  onStart: (me) => console.log(`@${me.username} is listening, ${whitelist.size} user(s) allowed`),
});
