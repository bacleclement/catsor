# VS Code Code Search Agent

An **educational** VS Code extension demonstrating how to build a code-search agent powered by a Chroma vector database.

## 🚀 Quick Start

### Prerequisites

- **Node.js** (v18+)
- **Docker** (for running local Chroma, or use Chroma Cloud)
- **VS Code** (v1.85+)

### Installation

```bash
# Install dependencies
npm install

# Option 1: Start local Chroma database (in a separate terminal)
docker run -p 8000:8000 chromadb/chroma

# Option 2: Use Chroma Cloud (skip Docker step, see Configuration)

# Compile the extension
npm run compile
```

### Running in VS Code

1. Open this project in VS Code
2. Press `F5` to launch the Extension Development Host
3. In the new VS Code window, open the Command Palette (`Cmd+Shift+P`)
4. Run: `Code Search Agent: Index Repository`
5. Run: `Code Search Agent: Ask Question`

## 🏗️ Architecture

```
src/
├── services/
│   ├── chromaClient.ts   # Chroma vector DB interface
│   └── fileIndexer.ts    # Tree-sitter code chunking
├── agent/
│   ├── planSchemas.ts    # Plan structure
│   ├── tools.ts          # Retrieval tools
│   └── agentLoop.ts      # Main agent loop
└── react-ui/             # React webview UI
```

## 🧪 Usage

### Example Queries

- "How does authentication work?"
- "Show me the `UserService` class"
- "Where are API routes defined?"

### CLI Indexing

```bash
# Index current directory
npm run ingest

# Index specific repository
ts-node scripts/chunk-and-ingest.ts /path/to/repo
```

## 🔧 Configuration

### Local Chroma

```bash
# Chroma server URL
CHROMA_URL=http://localhost:8000

# OpenAI API key (for embeddings)
OPENAI_API_KEY=sk-...

# Collection name
COLLECTION_NAME=workspace
```

### Chroma Cloud

You can use Chroma Cloud instead of running a local instance:

```bash
# Enable Chroma Cloud
USE_CHROMA_CLOUD=true

# Chroma Cloud credentials
CHROMA_API_KEY=your-api-key
CHROMA_TENANT=your-tenant
CHROMA_DATABASE=your-database

# Collection name
COLLECTION_NAME=workspace

# OpenAI API key (for embeddings)
OPENAI_API_KEY=sk-...
```

## 🚧 Limitations

This is an **educational demo**, not production-ready:

- No authentication or access control
- No error recovery or retry logic
- No incremental indexing (always full re-index)
- No LLM integration (heuristic planning only)
- Limited to TypeScript/JavaScript

## 📚 Resources

- [Chroma Documentation](https://docs.trychroma.com/)
- [Tree-sitter](https://tree-sitter.github.io/tree-sitter/)

---

**Happy Learning! 🎓**
