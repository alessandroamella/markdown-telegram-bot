import { autoRetry } from "@grammyjs/auto-retry";
import { Bot, GrammyError } from "grammy";
import { restoreMarkdown } from "./markdown";

const HELP = `# Markdown Formatter Bot

Send me any Markdown and I'll send it back formatted.

| You write | You get |
|:--|:--|
| \`**bold**\` | **bold** |
| \`*italic*\` | *italic* |
| \`~~strike~~\` | ~~strike~~ |
| \`==marked==\` | ==marked== |
| \`||spoiler||\` | <tg-spoiler>spoiler</tg-spoiler> |
| \`[text](url)\` | [text](https://t.me) |
| \`$x^2$\` | $x^2$ |

Also:

- headings, tables, block quotes and footnotes
- ordered, unordered and task lists
- code blocks, with syntax highlighting
- \`$$...$$\` formulas and \`<details>\` blocks
`;

export function createBot(token: string, whitelist: ReadonlySet<number>, client?: { apiRoot: string }) {
  const bot = new Bot(token, { client });
  bot.api.config.use(autoRetry({ maxRetryAttempts: 3, maxDelaySeconds: 60 }));

  bot.use(async (ctx, next) => {
    if (ctx.from && whitelist.has(ctx.from.id)) return next();
    console.log(`Ignored user ${ctx.from?.id}`);
  });

  bot.command(["start", "help"], (ctx) => ctx.replyWithRichMessage({ markdown: HELP }));

  bot.on("message:text", async (ctx) => {
    const { text, entities, message_id } = ctx.message;
    if (entities?.some((e) => e.type === "bot_command" && e.offset === 0)) return;
    try {
      await ctx.replyWithRichMessage({ markdown: restoreMarkdown(text, entities) });
    } catch (e) {
      // 400: Telegram refused this Markdown (e.g. more than 20 table columns, an image it cannot load)
      if (!(e instanceof GrammyError && e.error_code === 400)) throw e;
      console.error(e.description);
      await ctx.reply(`❌ Telegram couldn't format this message: ${e.description}`, { reply_parameters: { message_id } });
    }
  });

  bot.catch(({ error }) => console.error(error));
  return bot;
}
