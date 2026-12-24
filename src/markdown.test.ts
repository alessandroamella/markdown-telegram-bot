import { expect, test } from "bun:test";
import type { MessageEntity } from "grammy/types";
import { imagesToLinks, restoreMarkdown } from "./markdown";

const entity = (type: string, offset: number, length: number, extra = {}) => ({ type, offset, length, ...extra }) as MessageEntity;

test("text without entities is unchanged", () => {
  const table = "| a | b |\n|---|--:|\n| 1 | **2** |";
  expect(restoreMarkdown(table)).toBe(table);
});

test("puts the inline markers back, with emoji before them", () => {
  expect(restoreMarkdown("🤖 bold and code", [entity("bold", 3, 4), entity("code", 12, 4)])).toBe("🤖 **bold** and `code`");
});

test("nested entities close from the inside out", () => {
  expect(restoreMarkdown("ab", [entity("bold", 0, 2), entity("italic", 0, 2)])).toBe("***ab***");
  expect(restoreMarkdown("a b", [entity("bold", 0, 3), entity("strikethrough", 2, 1)])).toBe("**a ~~b~~**");
  expect(restoreMarkdown("ab", [entity("bold", 0, 1), entity("spoiler", 1, 1)])).toBe("**a**<tg-spoiler>b</tg-spoiler>");
});

test("markers stay next to the words", () => {
  expect(restoreMarkdown("a b c", [entity("bold", 1, 3)])).toBe("a **b** c");
  expect(restoreMarkdown("a  c", [entity("bold", 1, 2)])).toBe("a  c");
});

test("code blocks get their own lines and a long enough fence", () => {
  expect(restoreMarkdown("see x=1 ok", [entity("pre", 4, 3, { language: "py" })])).toBe("see \n```py\nx=1\n```\n ok");
  expect(restoreMarkdown("```", [entity("pre", 0, 3)])).toBe("````\n```\n````");
});

test("links", () => {
  expect(restoreMarkdown("go t.me", [entity("text_link", 0, 2, { url: "https://x.y/(a)" }), entity("url", 3, 4)])).toBe("[go](https://x.y/%28a%29) t.me");
});

test("images become links, except in code and custom emoji", () => {
  expect(imagesToLinks('![a](https://x.y/a_(1).png "T") ![](b.png)')).toBe("[🖼 a](https://x.y/a_(1).png) [🖼 image](b.png)");
  expect(imagesToLinks("[![build](https://x.y/b.svg)](https://x.y)")).toBe("[🖼 build](https://x.y)");
  const kept = "`![a](b)`\n```md\n![a](b)\n```\n![x](tg://emoji?id=1)";
  expect(imagesToLinks(kept)).toBe(kept);
  expect(imagesToLinks("```\n![a](b)\n```\n![a](b)")).toBe("```\n![a](b)\n```\n[🖼 a](b)");
});
