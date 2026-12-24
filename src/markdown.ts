import type { MessageEntity } from "grammy/types";

/** A code delimiter longer than any run of backticks in the text. */
const fence = (text: string, min: number) => "`".repeat(Math.max(min, ...(text.match(/`+/g) ?? []).map((run) => run.length + 1)));

/** The Markdown (or HTML) around an entity; null for those Telegram detects by itself (URLs, mentions...). */
function markers(entity: MessageEntity, text: string): [open: string, close: string] | null {
  switch (entity.type) {
    case "bold":
      return ["**", "**"];
    case "italic":
      return ["*", "*"];
    case "strikethrough":
      return ["~~", "~~"];
    case "spoiler":
      // not "||": inside a table it would split the cell
      return ["<tg-spoiler>", "</tg-spoiler>"];
    case "underline":
      return ["<u>", "</u>"];
    case "code": {
      const ticks = fence(text, 1);
      const pad = text.startsWith("`") || text.endsWith("`") ? " " : "";
      return [ticks + pad, pad + ticks];
    }
    case "text_link":
      // Telegram drops links written as "(<url>)"
      return ["[", `](${entity.url.replaceAll("(", "%28").replaceAll(")", "%29")})`];
    default:
      return null;
  }
}

/**
 * The Markdown the user typed. Telegram apps turn `**bold**`, `` `code` `` and the like into entities before sending,
 * so the text arrives without the markers: this puts them back. Everything else is left as written.
 */
export function restoreMarkdown(text: string, entities: MessageEntity[] = []): string {
  const inserts: { at: number; close: boolean; length: number; order: number; value: string }[] = [];
  const add = (start: number, end: number, open: string, close: string, order: number) => {
    inserts.push({ at: start, close: false, length: end - start, order, value: open });
    inserts.push({ at: end, close: true, length: end - start, order, value: close });
  };

  entities.forEach((entity, order) => {
    let start = entity.offset;
    let end = start + entity.length;
    if (entity.type === "pre") {
      const code = text.slice(start, end);
      const ticks = fence(code, 3);
      const before = start === 0 || text[start - 1] === "\n" ? "" : "\n";
      const after = end === text.length || text[end] === "\n" ? "" : "\n";
      add(start, end, `${before}${ticks}${entity.language ?? ""}\n`, `${code.endsWith("\n") ? "" : "\n"}${ticks}${after}`, order);
      return;
    }
    // "** bold **" is not bold: the markers go next to the words
    while (start < end && /\s/.test(text[start]!)) start++;
    while (end > start && /\s/.test(text[end - 1]!)) end--;
    if (start === end) return;
    const pair = markers(entity, text.slice(start, end));
    if (pair) add(start, end, ...pair, order);
  });

  // at the same point: first what ends there (inner before outer), then what starts there (outer before inner)
  inserts.sort((a, b) => {
    if (a.at !== b.at) return a.at - b.at;
    if (a.close !== b.close) return a.close ? -1 : 1;
    return a.close ? a.length - b.length || b.order - a.order : b.length - a.length || a.order - b.order;
  });

  let result = "";
  let done = 0;
  for (const { at, value } of inserts) {
    result += text.slice(done, at) + value;
    done = at;
  }
  return result + text.slice(done);
}

const CODE = /(^ {0,3}(`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:^ {0,3}\2[`~]*[ \t]*$|$(?![\s\S]))|(?<!`)(`+)(?!`)[\s\S]*?(?<!`)\3(?!`))/gm;
const IMAGE = /!\[([^\]\n]*)\]\(\s*<?((?!tg:)(?:[^\s()<>]|\([^\s()]*\))+)>?(?:\s+(?:"([^"\n]*)"|'([^'\n]*)'))?\s*\)/g;
const LINKED_IMAGE = new RegExp(`\\[\\s*${IMAGE.source}\\s*\\](?=\\()`, "g");

/** Images as links, for when Telegram cannot load one: it would refuse the whole message. Code is left as written. */
export function imagesToLinks(markdown: string): string {
  const convert = (s: string) =>
    s
      // an image that is already a link keeps the link's address
      .replace(LINKED_IMAGE, (_, alt, _url, t1, t2) => `[🖼 ${alt || t1 || t2 || "image"}]`)
      .replace(IMAGE, (_, alt, url, t1, t2) => `[🖼 ${alt || t1 || t2 || "image"}](${url})`);
  let result = "";
  let done = 0;
  for (const code of markdown.matchAll(CODE)) {
    result += convert(markdown.slice(done, code.index)) + code[0];
    done = code.index + code[0].length;
  }
  return result + convert(markdown.slice(done));
}
