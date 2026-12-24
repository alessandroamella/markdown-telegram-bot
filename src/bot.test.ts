import { afterAll, beforeEach, expect, test } from "bun:test";
import type { MessageEntity, Update } from "grammy/types";
import { createBot } from "./bot";

let calls: { method: string; body: any }[] = [];
let refuse = false;
const server = Bun.serve({
  port: 0,
  async fetch(req) {
    const method = req.url.split("/").pop()!;
    calls.push({ method, body: await req.json() });
    if (refuse && method === "sendRichMessage") return Response.json({ ok: false, error_code: 400, description: "Bad Request: nope" });
    return Response.json({ ok: true, result: { message_id: 2 } });
  },
});
afterAll(() => server.stop(true));
beforeEach(() => {
  calls = [];
  refuse = false;
});

const bot = createBot("1:x", new Set([7]), { apiRoot: server.url.origin });
bot.botInfo = { id: 1, is_bot: true, first_name: "b", username: "b_bot" } as typeof bot.botInfo;
const send = (from: number, text: string, entities?: MessageEntity[]) =>
  bot.handleUpdate({
    update_id: 1,
    message: { message_id: 1, date: 0, chat: { id: from, type: "private", first_name: "u" }, from: { id: from, is_bot: false, first_name: "u" }, text, entities },
  } as Update);

test("sends the Markdown back as a rich message", async () => {
  await send(7, "# T\n\nhi", [{ type: "bold", offset: 5, length: 2 }]);
  expect(calls).toEqual([{ method: "sendRichMessage", body: { chat_id: 7, rich_message: { markdown: "# T\n\n**hi**" } } }]);
});

test("ignores users outside the whitelist", async () => {
  await send(8, "hi");
  await send(8, "/start", [{ type: "bot_command", offset: 0, length: 6 }]);
  expect(calls).toEqual([]);
});

test("explains when Telegram refuses the message", async () => {
  refuse = true;
  await send(7, "hi");
  expect(calls.at(-1)).toMatchObject({ method: "sendMessage", body: { text: expect.stringContaining("nope") } });
});

test("/help answers, unknown commands do not", async () => {
  await send(7, "/help", [{ type: "bot_command", offset: 0, length: 5 }]);
  await send(7, "/nope", [{ type: "bot_command", offset: 0, length: 5 }]);
  expect(calls.map((c) => c.method)).toEqual(["sendRichMessage"]);
});

test("a refused image is sent again as a link", async () => {
  refuse = true;
  await send(7, "![a](https://x.y/a.png)");
  expect(calls.map((c) => c.body.rich_message?.markdown)).toEqual(["![a](https://x.y/a.png)", "[🖼 a](https://x.y/a.png)", undefined]);
});
