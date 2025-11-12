# VS Code Code Search Agent

An **educational** VS Code extension demonstrating how to build a code-search agent powered by a Chroma vector database.

This project showcases:
- 🧩 Strategic code chunking with Tree-sitter
- 🔍 Semantic code search with vector embeddings
- 🤖 Simple agent loop with planning and tool execution
- ⚛️ React-based webview UI
- 🎯 TypeScript throughout

## 🚀 Quick Start

### Prerequisites

1. **Node.js** (v18+)
2. **Docker** (for running Chroma)
3. **VS Code** (v1.85+)

### Installation

```bash
# Clone the repository
cd vscode-code-search-agent

# Install dependencies
npm install

# Start Chroma database (in a separate terminal)
docker run -p 8000:8000 chromadb/chroma

# Compile the extension
npm run compile
```

### Running in VS Code

1. Open this project in VS Code
2. Press `F5` to launch the Extension Development Host
3. In the new VS Code window, open the Command Palette (`Cmd+Shift+P`)
4. Run: `Code Search Agent: Index Repository`
   - This will index the current workspace into Chroma
5. Run: `Code Search Agent: Ask Question`
   - A webview will open where you can ask questions

## 🏗️ Architecture

```
vscode-code-search-agent/
│
├── extension.ts              # VS Code extension entry point
│
├── src/
│   ├── services/
│   │   ├── chromaClient.ts   # Chroma vector DB interface
│   │   └── fileIndexer.ts    # Tree-sitter code chunking
│   │
│   ├── agent/
│   │   ├── planSchemas.ts    # Plan structure (Zod schemas)
│   │   ├── tools.ts          # Retrieval tools
│   │   └── agentLoop.ts      # Main agent execution loop
│   │
│   └── react-ui/             # React webview UI
│       ├── App.tsx
│       └── components/
│
└── scripts/
    └── chunk-and-ingest.ts   # CLI indexing script
```

### Key Components

#### 1. **Strategic Code Chunking** (`fileIndexer.ts`)

Uses Tree-sitter to parse TypeScript/JavaScript files and extract semantic units:

- Functions, classes, interfaces, type declarations
- Token-aware splitting (respects embedding limits)
- Preserves file/line metadata

```typescript
const chunks = await indexer.chunkFile('src/app.tsx');
// Returns: [{ id, content, metadata: { file_path, symbol, line_range, language } }]
```

#### 2. **Chroma Vector Database** (`chromaClient.ts`)

Stores code chunks as vector embeddings for semantic search:

```typescript
// Semantic search
const results = await chromaService.semanticSearch("authentication logic", 5);

// Symbol search
const results = await chromaService.symbolSearch("UserService");

// File retrieval
const results = await chromaService.getFileChunks("src/auth/service.ts");
```

#### 3. **Agent Loop** (`agentLoop.ts`)

Simple plan-execute-synthesize loop:

1. **Generate Plan**: Heuristic-based (in production, use LLM)
2. **Execute Steps**: Run retrieval tools sequentially
3. **Synthesize Answer**: Combine results into readable answer

```typescript
const agent = new AgentLoop(chromaService);
const result = await agent.execute("How does authentication work?");
// Returns: { plan, finalAnswer, executionLog }
```

#### 4. **React UI** (`src/react-ui/`)

Webview interface with:
- Query input
- Plan visualization (step-by-step progress)
- Result display with code snippets
- Chroma connection status

## 🧪 Usage Examples

### Example Queries

Once indexed, try asking:

1. **"How does authentication work?"**
   - Semantic search finds auth-related code
   
2. **"Show me the `UserService` class"**
   - Symbol search finds exact matches

3. **"Where are API routes defined?"**
   - Finds route declarations and handlers

4. **"Find functions that handle file uploads"**
   - Semantic search for upload-related code

### CLI Indexing

You can also index repositories from the command line:

```bash
# Index current directory
npm run ingest

# Index specific repository
ts-node scripts/chunk-and-ingest.ts /path/to/repo

# With custom collection name
COLLECTION_NAME=my-project npm run ingest
```

## 🎓 Educational Features

### 1. Tree-sitter Code Parsing

See how AST traversal extracts semantic code units:

```typescript
// fileIndexer.ts - collectTreeNodes()
const wanted_nodes = ['function_declaration', 'class_declaration', ...];
const nodes = collectTreeNodes(tree.rootNode, wanted_nodes);
```

### 2. Token-Aware Chunking

Large functions are split intelligently:

```typescript
// fileIndexer.ts - splitNode()
// Splits along line boundaries, respects token limits
const parts = splitNode(nodeText, startLine);
```

### 3. Heuristic Planning

Simple query-to-plan mapping (replace with LLM in production):

```typescript
// planSchemas.ts - generateSimplePlan()
if (query.includes('how')) {
  steps.push({ toolType: 'semantic_search', ... });
  steps.push({ toolType: 'get_full_file', ... });
}
```

### 4. Webview Communication

Extension ↔ React messaging pattern:

```typescript
// extension.ts
panel.webview.postMessage({ type: 'QUERY_RESULT', data: result });

// App.tsx
window.addEventListener('message', (event) => {
  if (event.data.type === 'QUERY_RESULT') { ... }
});
```

## 🔧 Configuration

### Environment Variables

```bash
# Chroma server URL
CHROMA_URL=http://localhost:8000

# OpenAI API key (for embeddings)
# Use "mock-key-for-demo" for local testing
OPENAI_API_KEY=sk-...

# Collection name
COLLECTION_NAME=workspace
```

### Extension Settings

Currently none - this is a minimal educational demo.

## 🚧 Limitations (by Design)

This is an **educational demo**, not production-ready:

❌ No authentication or access control  
❌ No error recovery or retry logic  
❌ No incremental indexing (always full re-index)  
❌ No LLM integration (heuristic planning only)  
❌ No streaming UI updates  
❌ Limited to TypeScript/JavaScript  

For production use, consider:
- Implementing incremental indexing with file watchers
- Using an LLM for plan generation and answer synthesis
- Adding caching and rate limiting
- Supporting more languages
- Adding comprehensive error handling

## 📚 Learn More

### Key Concepts

**Vector Embeddings**: Numerical representations of text that capture semantic meaning. Similar code has similar embeddings.

**Semantic Search**: Finding code by meaning, not exact text match. "login function" finds authentication code.

**Tree-sitter**: Incremental parser that builds ASTs for many languages. Enables precise code extraction.

**CQRS Agent Pattern**: Plan (command) → Execute (query tools) → Synthesize (respond).

### Related Resources

- [Chroma Documentation](https://docs.trychroma.com/)
- [Tree-sitter](https://tree-sitter.github.io/tree-sitter/)
- [VS Code Extension API](https://code.visualstudio.com/api)
- [OpenAI Embeddings](https://platform.openai.com/docs/guides/embeddings)

## 🤝 Contributing

This is an educational project. Feel free to:
- Fork and experiment
- Extend to other languages
- Add LLM integration
- Improve the UI
- Share your learnings!

## 📝 License

MIT License - see LICENSE file

## 💡 Next Steps

To extend this project:

1. **Add LLM Integration**: Replace heuristic planning with GPT-4 or Claude
2. **Support More Languages**: Add Python, Java, etc. with Tree-sitter grammars
3. **Incremental Indexing**: Watch for file changes and update only diffs
4. **Streaming UI**: Show results as they arrive
5. **RAG Pipeline**: Add reranking, context filtering, citation tracking
6. **Multi-Repo Support**: Index and search across multiple repositories

---

**Happy Learning! 🎓**

Questions? Issues? Open a GitHub issue or discussion.

