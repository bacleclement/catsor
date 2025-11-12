import { ChromaClient, CloudClient, Collection, DefaultEmbeddingFunction, OpenAIEmbeddingFunction } from "chromadb";

export interface ChunkMetadata {
  file_path: string;
  symbol?: string;
  line_range: [number, number];
  language: string;
}

export interface CodeChunk {
  id: string;
  content: string;
  metadata: ChunkMetadata;
}

export class ChromaService {
  private client: ChromaClient | CloudClient;
  private collection: Collection | null = null;
  private embeddingFunction?: DefaultEmbeddingFunction | OpenAIEmbeddingFunction;
  private isCloudMode: boolean;

  constructor() {
    this.isCloudMode = !!process.env.USE_CHROMA_CLOUD;

    if (!this.isCloudMode) {
      this.embeddingFunction = new DefaultEmbeddingFunction({
        model: 'Xenova/all-MiniLM-L6-v2',
        revision: 'main',
        quantized: false,
      });
      this.client = new ChromaClient({ path: process.env.CHROMA_URL || 'http://localhost:8000' });
    } else {
      const openaiKey = process.env.OPENAI_API_KEY;
      if (openaiKey) {
        this.embeddingFunction = new OpenAIEmbeddingFunction({
          openai_api_key: openaiKey,
          openai_model: "text-embedding-3-small",
        });
      }
      
      this.client = new CloudClient({
        apiKey: process.env.CHROMA_API_KEY!,
        tenant: process.env.CHROMA_TENANT!,
        database: process.env.CHROMA_DATABASE!,
      });
    }
  }


  async getOrCreateCollection(name: string): Promise<Collection> {
    try {
      const params: any = { name };
      
      if (this.embeddingFunction) {
        params.embeddingFunction = this.embeddingFunction;
      }
      
      this.collection = await this.client.getOrCreateCollection(params);
      return this.collection;
    } catch (error) {
      throw new Error(`Failed to get/create collection: ${error}`);
    }
  }

  async addChunks(chunks: CodeChunk[]): Promise<void> {
    if (!this.collection) {
      throw new Error(
        "Collection not initialized. Call getOrCreateCollection first."
      );
    }

    const ids = chunks.map((c) => c.id);
    const documents = chunks.map((c) => c.content);

    const metadatas = chunks.map((c) => ({
      file_path: c.metadata.file_path,
      symbol: c.metadata.symbol || "",
      line_start: c.metadata.line_range[0],
      line_end: c.metadata.line_range[1],
      language: c.metadata.language,
    }));

    await this.collection.add({
      ids,
      documents,
      metadatas,
    });
  }

  /**
   * Semantic search: Find code chunks similar to the query text
   */
  async semanticSearch(query: string, nResults: number = 5): Promise<any> {
    if (!this.collection) {
      throw new Error("Collection not initialized.");
    }

    const startTime = Date.now();

    const results = await this.collection.query({
      queryTexts: [query],
      nResults,
    });

    const searchTime = Date.now() - startTime;

    const metadatas = results.metadatas[0]?.map((m: any) => ({
      ...m,
      line_range: [m.line_start, m.line_end],
    }));

    const distances = results.distances?.[0] || [];

    const scores = distances.map((distance: number) => {
      const exponentialScore = Math.exp(-distance * 1.5);
      const similarity = exponentialScore;
      const percentage = Math.round(similarity * 100);
      
      return {
        distance: distance,
        similarity: similarity,
        percentage: percentage,
      };
    });

    return {
      ids: results.ids[0],
      documents: results.documents[0],
      metadatas,
      distances,
      scores,
      searchMetadata: {
        query,
        searchTime,
        resultsReturned: results.ids[0]?.length || 0,
        embeddingModel: this.isCloudMode ? 'text-embedding-3-small' : 'all-MiniLM-L6-v2',
        dimensions: this.isCloudMode ? 1536 : 384,
      },
    };
  }

  async symbolSearch(symbolName: string): Promise<any> {
    if (!this.collection) {
      throw new Error("Collection not initialized.");
    }

    const results = await this.collection.get({
      where: { symbol: { $eq: symbolName } },
    });

    const metadatas = results.metadatas?.map((m: any) => ({
      ...m,
      line_range: [m.line_start, m.line_end],
    }));

    return {
      ids: results.ids,
      documents: results.documents,
      metadatas,
    };
  }

  async getFileChunks(filePath: string): Promise<any> {
    if (!this.collection) {
      throw new Error("Collection not initialized.");
    }

    const results = await this.collection.get({
      where: { file_path: { $eq: filePath } },
    });

    const metadatas = results.metadatas?.map((m: any) => ({
      ...m,
      line_range: [m.line_start, m.line_end],
    }));

    return {
      ids: results.ids,
      documents: results.documents,
      metadatas,
    };
  }

  async getAllChunks(limit?: number): Promise<any> {
    if (!this.collection) {
      throw new Error("Collection not initialized.");
    }

    const results = await this.collection.get({
      limit,
    });

    const metadatas = results.metadatas?.map((m: any) => ({
      ...m,
      line_range: [m.line_start, m.line_end],
    }));

    return {
      ids: results.ids,
      documents: results.documents,
      metadatas,
    };
  }

  async deleteChunks(ids: string[]): Promise<void> {
    if (!this.collection) {
      throw new Error("Collection not initialized.");
    }

    await this.collection.delete({ ids });
  }

  async listCollections(): Promise<any[]> {
    return await this.client.listCollections();
  }

  async deleteCollection(name: string): Promise<void> {
    await this.client.deleteCollection({ name });
  }
  
  isCloudDeployment(): boolean {
    return !!process.env.USE_CHROMA_CLOUD;
  }
}
