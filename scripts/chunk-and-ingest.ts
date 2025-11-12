/**
 * Chunk and Ingest Script
 * 
 * CLI script to index a repository into Chroma vector database.
 * This can be run standalone or called from the VS Code extension.
 * 
 * Usage:
 *   ts-node scripts/chunk-and-ingest.ts [repo-path]
 * 
 * Example:
 *   ts-node scripts/chunk-and-ingest.ts /path/to/my-project
 */

import * as fs from 'fs';
import * as path from 'path';
import ignore from 'ignore';
import { ChromaService } from '../src/services/chromaClient';
import { FileIndexer } from '../src/services/fileIndexer';

// Configuration
const CHROMA_URL = process.env.CHROMA_URL || 'http://localhost:8000';
const COLLECTION_NAME = process.env.COLLECTION_NAME || 'workspace';

// Directories to exclude from indexing
const DEFAULT_EXCLUDE_DIRS = new Set([
  'node_modules',
  'dist',
  'build',
  'out',
  '.git',
  'coverage',
  '.next',
  '.cache',
]);

/**
 * Main entry point
 */
async function main() {
  const args = process.argv.slice(2);
  const repoPath = args[0] || process.cwd();

  console.log('🚀 Code Search Agent - Repository Indexer\n');
  console.log(`Repository: ${repoPath}`);
  console.log(`Chroma URL: ${CHROMA_URL}`);
  console.log(`Collection: ${COLLECTION_NAME}\n`);

  // Validate repository path
  if (!fs.existsSync(repoPath)) {
    console.error(`❌ Error: Repository path does not exist: ${repoPath}`);
    process.exit(1);
  }

  try {
    // Initialize services
    console.log('🔧 Initializing services...');
    const chromaService = new ChromaService();
    const indexer = new FileIndexer();

    // Create collection
    console.log(`📦 Creating/getting collection: ${COLLECTION_NAME}...`);
    await chromaService.getOrCreateCollection(COLLECTION_NAME);

    // Find files to index
    console.log('🔍 Scanning repository for TypeScript files...');
    const files = findTypeScriptFiles(repoPath);
    console.log(`Found ${files.length} TypeScript files\n`);

    if (files.length === 0) {
      console.log('⚠️  No TypeScript files found. Nothing to index.');
      return;
    }

    // Process each file
    let totalChunks = 0;
    let processedFiles = 0;
    let failedFiles = 0;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const relativePath = path.relative(repoPath, file);
      const progress = `[${i + 1}/${files.length}]`;

      try {
        process.stdout.write(`${progress} Processing ${relativePath}...`);

        // Chunk the file
        const chunks = await indexer.chunkFile(file);

        if (chunks.length > 0) {
          // Add chunks to Chroma
          await chromaService.addChunks(chunks);
          totalChunks += chunks.length;
          processedFiles++;
          console.log(` ✅ (${chunks.length} chunks)`);
        } else {
          console.log(` ⏭️  (no extractable code)`);
        }
      } catch (error) {
        failedFiles++;
        console.log(` ❌ Error: ${error}`);
      }
    }

    // Cleanup
    indexer.dispose();

    // Summary
    console.log('\n📊 Indexing Summary:');
    console.log(`   Total files: ${files.length}`);
    console.log(`   Processed: ${processedFiles}`);
    console.log(`   Failed: ${failedFiles}`);
    console.log(`   Total chunks: ${totalChunks}`);
    console.log(`   Avg chunks/file: ${(totalChunks / processedFiles).toFixed(1)}`);
    console.log('\n✅ Indexing complete!');
    console.log(`\n💡 You can now query this collection using the VS Code extension.`);

  } catch (error) {
    console.error(`\n❌ Fatal error: ${error}`);
    if (error instanceof Error) {
      console.error(error.stack);
    }
    process.exit(1);
  }
}

/**
 * Find all TypeScript files in a directory
 * Respects .gitignore if present
 */
function findTypeScriptFiles(rootPath: string): string[] {
  const files: string[] = [];
  
  // Load .gitignore if exists
  const ig = ignore();
  const gitignorePath = path.join(rootPath, '.gitignore');
  if (fs.existsSync(gitignorePath)) {
    const gitignoreContent = fs.readFileSync(gitignorePath, 'utf-8');
    ig.add(gitignoreContent);
  }

  // Recursive directory walker
  function walk(dir: string) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      const relativePath = path.relative(rootPath, fullPath);

      // Skip ignored paths
      if (ig.ignores(relativePath)) {
        continue;
      }

      if (entry.isDirectory()) {
        // Skip default excluded directories
        if (DEFAULT_EXCLUDE_DIRS.has(entry.name)) {
          continue;
        }
        walk(fullPath);
      } else if (entry.isFile()) {
        // Include .ts and .tsx files
        if (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) {
          files.push(fullPath);
        }
      }
    }
  }

  walk(rootPath);
  return files;
}

// Run the script
if (require.main === module) {
  main().catch((error) => {
    console.error('Unhandled error:', error);
    process.exit(1);
  });
}

export { main as ingestRepo };

