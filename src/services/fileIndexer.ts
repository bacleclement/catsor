import Parser from 'tree-sitter';
import TypeScript from 'tree-sitter-typescript';
import { encoding_for_model } from 'tiktoken';
import * as fs from 'fs';
import * as path from 'path';
import { CodeChunk, ChunkMetadata } from './chromaClient';

const TS_CONFIG = {
  wanted_nodes: new Set([
    'function_declaration',
    'arrow_function',
    'function',
    'method_definition',
    'class_declaration',
    'interface_declaration',
    'type_alias_declaration',
    'enum_declaration',
  ]),
};

interface ChunkPart {
  content: string;
  start: number;
  end: number;
}

export class FileIndexer {
  private parser: Parser;
  private encoder: any;
  private maxTokens: number = 512;

  constructor() {
    this.parser = new Parser();
    this.encoder = encoding_for_model('text-embedding-3-small');
  }

  async chunkFile(filePath: string): Promise<CodeChunk[]> {
    const ext = path.extname(filePath);
    const language = this.getLanguage(ext);

    if (!language) {
      return [];
    }

    if (ext === '.tsx' || ext === '.jsx') {
      this.parser.setLanguage(TypeScript.tsx);
    } else {
      this.parser.setLanguage(TypeScript.typescript);
    }

    const content = fs.readFileSync(filePath, 'utf-8');
    const tree = this.parser.parse(content);
    const nodes = this.collectTreeNodes(tree.rootNode, TS_CONFIG.wanted_nodes);
    const chunks: CodeChunk[] = [];
    
    for (const node of nodes) {
      const nodeText = content.substring(node.startIndex, node.endIndex);
      const startLine = node.startPosition.row + 1;
      const endLine = node.endPosition.row + 1;
      const symbol = this.extractSymbol(node, content);
      
      const tokenCount = this.countTokens(nodeText);
      
      if (tokenCount <= this.maxTokens) {
        chunks.push({
          id: `${filePath}:${startLine}-${endLine}`,
          content: nodeText,
          metadata: {
            file_path: filePath,
            symbol,
            line_range: [startLine, endLine],
            language,
          },
        });
      } else {
        const parts = this.splitNode(nodeText, startLine);
        for (const part of parts) {
          chunks.push({
            id: `${filePath}:${part.start}-${part.end}`,
            content: part.content,
            metadata: {
              file_path: filePath,
              symbol: symbol ? `${symbol} (part)` : undefined,
              line_range: [part.start, part.end],
              language,
            },
          });
        }
      }
    }

    if (chunks.length === 0 && content.trim().length > 0) {
      const tokenCount = this.countTokens(content);
      const lines = content.split('\n').length;
      
      if (tokenCount <= this.maxTokens) {
        chunks.push({
          id: `${filePath}:1-${lines}`,
          content: content.trim(),
          metadata: {
            file_path: filePath,
            symbol: path.basename(filePath, ext),
            line_range: [1, lines],
            language,
          },
        });
      } else {
        const parts = this.splitNode(content, 1);
        for (const part of parts) {
          chunks.push({
            id: `${filePath}:${part.start}-${part.end}`,
            content: part.content,
            metadata: {
              file_path: filePath,
              symbol: `${path.basename(filePath, ext)} (part)`,
              line_range: [part.start, part.end],
              language,
            },
          });
        }
      }
    }

    return chunks;
  }

  private collectTreeNodes(node: Parser.SyntaxNode, wantedTypes: Set<string>): Parser.SyntaxNode[] {
    const nodes: Parser.SyntaxNode[] = [];

    if (wantedTypes.has(node.type)) {
      nodes.push(node);
      return nodes;
    }

    for (const child of node.children) {
      nodes.push(...this.collectTreeNodes(child, wantedTypes));
    }

    return nodes;
  }

  private extractSymbol(node: Parser.SyntaxNode, content: string): string | undefined {
    for (const child of node.children) {
      if (child.type === 'identifier' || child.type === 'type_identifier') {
        return content.substring(child.startIndex, child.endIndex);
      }
    }
    return undefined;
  }

  private splitNode(content: string, startLine: number): ChunkPart[] {
    const lines = content.split('\n');
    const parts: ChunkPart[] = [];
    
    let currentChunk: string[] = [];
    let currentTokens = 0;
    let chunkStartLine = startLine;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const lineTokens = this.countTokens(line);

      if (currentTokens + lineTokens > this.maxTokens && currentChunk.length > 0) {
        parts.push({
          content: currentChunk.join('\n'),
          start: chunkStartLine,
          end: startLine + i - 1,
        });
        
        currentChunk = [line];
        currentTokens = lineTokens;
        chunkStartLine = startLine + i;
      } else {
        currentChunk.push(line);
        currentTokens += lineTokens;
      }
    }

    if (currentChunk.length > 0) {
      parts.push({
        content: currentChunk.join('\n'),
        start: chunkStartLine,
        end: startLine + lines.length - 1,
      });
    }

    return parts;
  }

  private countTokens(text: string): number {
    try {
      const tokens = this.encoder.encode(text);
      return tokens.length;
    } catch (error) {
      return Math.ceil(text.length / 4);
    }
  }

  private getLanguage(ext: string): string | null {
    const map: Record<string, string> = {
      '.ts': 'typescript',
      '.tsx': 'typescript',
      '.js': 'javascript',
      '.jsx': 'javascript',
    };
    return map[ext] || null;
  }

  dispose(): void {
    this.encoder.free();
  }
}

