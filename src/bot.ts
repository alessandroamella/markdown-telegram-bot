import { autoRetry } from "@grammyjs/auto-retry";
import { Bot, GrammyError } from "grammy";
import { imagesToLinks, restoreMarkdown } from "./markdown";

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

/** Telegram refused the content (e.g. more than 20 table columns). */
const isRefused = (e: unknown): e is GrammyError => e instanceof GrammyError && e.error_code === 400;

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
    const markdown = restoreMarkdown(text, entities);
    const withoutImages = imagesToLinks(markdown);
    try {
      await ctx.replyWithRichMessage({ markdown }).catch((e) => {
        // one image Telegram cannot load is enough for it to refuse the message
        if (!isRefused(e) || withoutImages === markdown) throw e;
        console.log(`${e.description}: trying again with links instead of images`);
        return ctx.replyWithRichMessage({ markdown: withoutImages });
      });
    } catch (e) {
      if (!isRefused(e)) throw e;
      console.error(e.description);
      await ctx.reply(`❌ Telegram couldn't format this message: ${e.description}`, { reply_parameters: { message_id } });
    }
  });

  bot.catch(({ error }) => console.error(error));
  return bot;
}
