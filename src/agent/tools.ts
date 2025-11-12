import { ChromaService } from '../services/chromaClient';

export interface ToolResult {
  success: boolean;
  data?: any;
  error?: string;
}

export class AgentTools {
  constructor(private chromaService: ChromaService) {}

  async semanticSearch(query: string, nResults: number = 5): Promise<ToolResult> {
    try {
      const results = await this.chromaService.semanticSearch(query, nResults);
      
      const formatted = results.documents.map((doc: string, idx: number) => ({
        rank: idx + 1,
        content: doc,
        file: results.metadatas[idx].file_path,
        symbol: results.metadatas[idx].symbol,
        lines: results.metadatas[idx].line_range,
        
        scores: {
          distance: results.scores[idx].distance,        // Raw distance (0-2, lower = better)
          similarity: results.scores[idx].similarity,    // Normalized (0-1, higher = better)
          percentage: results.scores[idx].percentage,    // Human-readable (0-100%)
        },
        
        metadata: {
          language: results.metadatas[idx].language,
          chunkSize: doc.length,
        },
      }));

      return {
        success: true,
        data: {
          results: formatted,
          searchMetadata: results.searchMetadata,
        },
      };
    } catch (error) {
      return {
        success: false,
        error: String(error),
      };
    }
  }

  async symbolSearch(symbolName: string): Promise<ToolResult> {
    try {
      const results = await this.chromaService.symbolSearch(symbolName);
      
      if (results.ids.length === 0) {
        return {
          success: true,
          data: [],
        };
      }

      const formatted = results.documents.map((doc: string, idx: number) => ({
        content: doc,
        file: results.metadatas[idx].file_path,
        symbol: results.metadatas[idx].symbol,
        lines: results.metadatas[idx].line_range,
      }));

      return {
        success: true,
        data: formatted,
      };
    } catch (error) {
      return {
        success: false,
        error: String(error),
      };
    }
  }

  async getFullFile(filePath: string): Promise<ToolResult> {
    try {
      const results = await this.chromaService.getFileChunks(filePath);
      
      if (results.ids.length === 0) {
        return {
          success: false,
          error: `File not found: ${filePath}`,
        };
      }

      const sortedChunks = results.documents
        .map((doc: string, idx: number) => ({
          content: doc,
          startLine: results.metadatas[idx].line_range[0],
        }))
        .sort((a: any, b: any) => a.startLine - b.startLine);

      const fullContent = sortedChunks
        .map((chunk: any) => `// Lines ${chunk.startLine}+\n${chunk.content}`)
        .join('\n\n');

      return {
        success: true,
        data: {
          filePath,
          content: fullContent,
          chunkCount: sortedChunks.length,
        },
      };
    } catch (error) {
      return {
        success: false,
        error: String(error),
      };
    }
  }

  async regexSearch(pattern: string, documents: string[]): Promise<ToolResult> {
    try {
      const regex = new RegExp(pattern, 'gi');
      const matches: Array<{ document: string; matches: string[] }> = [];

      for (const doc of documents) {
        const found = doc.match(regex);
        if (found && found.length > 0) {
          matches.push({
            document: doc,
            matches: found,
          });
        }
      }

      return {
        success: true,
        data: matches,
      };
    } catch (error) {
      return {
        success: false,
        error: `Invalid regex pattern: ${error}`,
      };
    }
  }

  static getAvailableTools(): string[] {
    return [
      'semantic_search - Find code by meaning/intent',
      'symbol_search - Find code by exact name',
      'get_full_file - Get complete file content',
      'regex_search - Pattern matching in results',
    ];
  }

  static getToolDefinitions() {
    return [
      {
        type: 'function' as const,
        function: {
          name: 'semantic_search',
          description: 'Find code by meaning/intent (e.g., "authentication logic")',
          parameters: {
            type: 'object',
            properties: {
              query: { type: 'string', description: 'The semantic search query' },
              nResults: { type: 'number', description: 'Number of results to return (default: 5)' },
            },
            required: ['query'],
          },
        },
      },
      {
        type: 'function' as const,
        function: {
          name: 'symbol_search',
          description: 'Find code by exact symbol name (e.g., "UserService" class)',
          parameters: {
            type: 'object',
            properties: {
              symbolName: { type: 'string', description: 'The exact symbol name to search for' },
            },
            required: ['symbolName'],
          },
        },
      },
      {
        type: 'function' as const,
        function: {
          name: 'get_full_file',
          description: 'Retrieve complete file content for context',
          parameters: {
            type: 'object',
            properties: {
              filePath: { type: 'string', description: 'The file path to retrieve' },
            },
            required: ['filePath'],
          },
        },
      },
    ];
  }

  async executeTool(name: string, args: any, previousResults: any[] = []): Promise<ToolResult> {
    switch (name) {
      case 'semantic_search':
        return this.semanticSearch(args.query, args.nResults || 5);
      case 'symbol_search':
        return this.symbolSearch(args.symbolName);
      case 'get_full_file':
        return this.getFullFile(args.filePath);
      default:
        return { success: false, error: `Unknown tool: ${name}` };
    }
  }
}

