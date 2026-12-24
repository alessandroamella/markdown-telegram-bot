# markdown-telegram-bot

A Telegram bot that sends your Markdown back formatted: headings, tables, lists, code, formulas, footnotes and more.
It uses Telegram's [rich messages](https://core.telegram.org/bots/api#rich-message-formatting-options) through [grammY](https://grammy.dev).

## Setup

Needs [Bun](https://bun.sh). Create a `.env` file:

```sh
BOT_TOKEN=token_from_BotFather
WHITELIST=123456789,987654321 # user IDs allowed to use the bot
```

```sh
bun install
bun start
```

`bun test` runs the tests, `bun run typecheck` checks the types.

## Deploy

With pm2: `git pull && bun install --frozen-lockfile --production && pm2 restart "Markdown Bot"`
(the first time `pm2 start ecosystem.config.cjs`).
