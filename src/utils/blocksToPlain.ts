import { Block } from "../Editor/types";
import { Node, Schema  } from "prosemirror-model"
import { defaultMarkdownParser, schema, MarkdownParser, defaultMarkdownSerializer, MarkdownSerializer } from "prosemirror-markdown"
import { tableNodes } from "prosemirror-tables"


// todo: 解析不了数学公式和表格
// 要加别的 tokenizer，没时间折腾了

// Create a new schema that includes table nodes and math_node
const mySchema = new Schema({
  nodes: defaultMarkdownParser.schema.spec.nodes
    .append(tableNodes({
      tableGroup: "block",
      cellContent: "block+",
      cellAttributes: {
        background: { default: null },
      },
    }))
    .append({
      math_node: {
        inline: true,
        group: "inline",
        atom: true,
        attrs: {
          latex: { default: "" },
          displayMode: { default: false },
        },
        parseDOM: [
          {
            tag: 'span[data-type="mathNode"]',
            getAttrs: (el: Element) => ({
              latex: (el as HTMLElement).getAttribute('data-latex') || '',
              displayMode: ((el as HTMLElement).getAttribute('data-display') || '') === 'true',
            }),
          },
        ],
        toDOM: (node: any) => [
          'span',
          {
            'data-type': 'mathNode',
            'data-latex': node.attrs.latex,
            'data-display': String(node.attrs.displayMode),
          },
        ],
      },
    }),
  marks: defaultMarkdownParser.schema.spec.marks
});

// Create a new parser with the new schema
const parser = new MarkdownParser(mySchema, defaultMarkdownParser.tokenizer,
    Object.assign(
    {}, defaultMarkdownParser.tokens, {
        table: { block: "table" },
        table_row: { block: "table_row" },
        table_header: { block: "table_header" },
        table_cell: { block: "table_cell" },
        bullet_list: { block: "bullet_list" },
        ordered_list: { block: "ordered_list" },
        list_item: { block: "list_item" },
    })
);

const toCamelCase = (str: string) => {
  return str.replace(/_([a-z])/g, (g) => g[1].toUpperCase());
};

const convertMarkType = (markType: string) => {
  switch (markType) {
    case 'link':
      return 'link';
    case 'strong':
      return 'bold';
    case 'em':
      return 'italic';
    case 'code':
      return 'code';
    default:
      return markType;
  }
}

const convertMarkTypeReverse = (markType: string) => {
  switch (markType) {
    case 'link':
      return 'link';
    case 'bold':
      return 'strong';
    case 'italic':
      return 'em';
    case 'code':
      return 'code';
    default:
      return markType;
  }
}

const processNode = (node: any): any => {
  if (!node || typeof node !== 'object') {
    return node;
  }

  if (node.marks) {
    node.marks = node.marks.map((mark: any) => {
      return {
        ...mark,
        type: convertMarkType(mark.type),
      };
    });
  }
  if (Array.isArray(node.content)) {
    node.content = node.content.map(processNode);
  }

  return {
    ...node,
    // id: Math.random().toString(36).slice(2, 10),
    type: toCamelCase(node.type),
  };
};

const nodeToBlock = (node: {
    type: string;
    content: any[];
    attrs?: any;
    marks?: any[];
    text?: string;
}): Block => {
  const processedNode = processNode(node);
  return processedNode;
}

export const markdownToBlocks = (markdown: string): Block | null => {
  if (!markdown) return null;
  const rootnode: Node = parser.parse(markdown);
  const json_notation = rootnode.toJSON();
  if (!json_notation.content) return null;

  const result = nodeToBlock(json_notation) as Block;
  console.log("[markdownToBlocks] resulting blocks:", result);
  return result;
};

const toSnakeCase = (str: string) => {
  if (str === 'hardBreak') return 'hard_break'; // Special case
  return str.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
};

// 允许输出到 Markdown 的 marks 白名单（基于默认 serializer 支持的 marks）
const ALLOWED_MARK_TYPES = new Set<string>(Object.keys(defaultMarkdownSerializer.marks));

const processNodeForMarkdown = (node: any): any => {
  if (!node || typeof node !== 'object') return node;

  const nextMarks = Array.isArray(node.marks)
    ? node.marks
        .map((mark: any) => ({ ...mark, type: convertMarkTypeReverse(mark.type) }))
        .filter((mark: any) => ALLOWED_MARK_TYPES.has(mark.type))
    : undefined;

  const nextContent = Array.isArray(node.content)
    ? node.content.map(processNodeForMarkdown)
    : undefined;

  return {
    ...node,
    ...(nextMarks ? { marks: nextMarks } : {}),
    ...(nextContent ? { content: nextContent } : {}),
    type: toSnakeCase(node.type),
  };
};

export const blocksToMarkdown = (blocks: Block[]): string => {
  if (!blocks || blocks.length === 0) return '';

  const contentNodes = blocks.flatMap(block => {
    if (block.content && Array.isArray(block.content.content)) {
      return block.content.content;
    }
    return [];
  });

  // 深拷贝再处理，避免修改原始 block.content 的结构（TipTap 仍需使用原始 schema 的 mark 名，如 'bold'）
  const cloned = JSON.parse(JSON.stringify(contentNodes));
  const processedContent = cloned.map(processNodeForMarkdown);

  const doc = {
    type: 'doc',
    content: processedContent,
  };

  const serializer = new MarkdownSerializer({
    ...defaultMarkdownSerializer.nodes,
    table(state, node) {
      state.write("\n");
      node.content.forEach((row, _, i) => {
        state.render(row, node, i);
        if (i === 0) {
          state.write("| ");
          for (let i = 0; i < row.childCount; i++) {
            state.write("--- | ");
          }
          state.write("\n");
        }
      });
      state.write("\n");
    },
    table_row(state, node) {
      state.write("| ");
      node.content.forEach((cell, _, i) => {
        state.render(cell, node, i);
        state.write(" | ");
      });
      state.write("\n");
    },
    table_header(state, node) {
      state.renderInline(node);
    },
    table_cell(state, node) {
      state.renderInline(node);
    },
    math_node(state, node) {
      const latex = node.attrs?.latex ?? '';
      const display = !!node.attrs?.displayMode;
      if (display) {
        // Block display math
        state.write(`\n$$${latex}$$\n`);
      } else {
        // Inline math
        state.write(`$${latex}$`);
      }
    },
  }, defaultMarkdownSerializer.marks);

  const node = Node.fromJSON(mySchema, doc);
  return serializer.serialize(node);
};

export default blocksToMarkdown;