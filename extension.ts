import * as vscode from "vscode";
import * as path from "path";
import * as fs from "fs";
import { ChromaService } from "./src/services/chromaClient";
import { FileIndexer } from "./src/services/fileIndexer";
import { Agent } from "./src/agent/agentLoop";
import { Plan } from "./src/agent/planSchemas";

let outputChannel: vscode.OutputChannel;

export function activate(context: vscode.ExtensionContext) {
  outputChannel = vscode.window.createOutputChannel("Code Search Agent");
  outputChannel.appendLine("Code Search Agent extension activated!");

  const startCommand = vscode.commands.registerCommand(
    "codeSearchAgent.start",
    () => {
      createAgentPanel(context);
    }
  );

  const indexCommand = vscode.commands.registerCommand(
    "codeSearchAgent.indexRepo",
    async () => {
      await indexWorkspace();
    }
  );

  context.subscriptions.push(startCommand, indexCommand, outputChannel);
}

function createAgentPanel(context: vscode.ExtensionContext) {
  const panel = vscode.window.createWebviewPanel(
    "codeSearchAgent",
    "Code Search Agent",
    vscode.ViewColumn.One,
    {
      enableScripts: true,
      retainContextWhenHidden: true,
      localResourceRoots: [
        vscode.Uri.joinPath(context.extensionUri, "dist", "webview"),
      ],
    }
  );

  panel.webview.html = getWebviewContent(panel.webview, context.extensionUri);

  const chromaService = new ChromaService();

  panel.webview.onDidReceiveMessage(
    async (message) => {
      switch (message.type) {
        case "QUERY":
          await handleQuery(message.query, panel.webview, chromaService);
          break;
        case "INDEX":
          await indexWorkspace();
          panel.webview.postMessage({
            type: "INDEX_COMPLETE",
            message: "Indexing complete! You can now ask questions.",
          });
          break;
      }
    },
    undefined,
    context.subscriptions
  );
}

async function handleQuery(
  query: string,
  webview: vscode.Webview,
  chromaService: ChromaService
): Promise<void> {
  try {
    outputChannel.appendLine(`\nProcessing query: ${query}`);
    await chromaService.getOrCreateCollection("workspace");
    
    const progressCallback = (plan: Plan) => {
      webview.postMessage({
        type: "STEP_UPDATE",
        plan: plan,
      });
    };

    const agent = new Agent(chromaService, progressCallback);
    const result = await agent.execute(query);

    webview.postMessage({
      type: "QUERY_RESULT",
      data: {
        plan: result.plan,
        answer: result.finalAnswer,
        log: result.executionLog,
      },
    });

    outputChannel.appendLine("Query completed successfully");
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    outputChannel.appendLine(`Error: ${errorMessage}`);

    webview.postMessage({
      type: "ERROR",
      error: errorMessage,
    });

    vscode.window.showErrorMessage(`Code Search Agent Error: ${errorMessage}`);
  }
}

async function indexWorkspace(): Promise<void> {
  const workspaceFolders = vscode.workspace.workspaceFolders;

  if (!workspaceFolders || workspaceFolders.length === 0) {
    vscode.window.showErrorMessage("No workspace folder open");
    return;
  }

  const workspacePath = workspaceFolders[0].uri.fsPath;

  await vscode.window.withProgress(
    {
      location: vscode.ProgressLocation.Notification,
      title: "Indexing workspace...",
      cancellable: false,
    },
    async (progress) => {
      try {
        outputChannel.appendLine(`\nIndexing workspace: ${workspacePath}`);

        const chromaService = new ChromaService();
        const indexer = new FileIndexer();

        await chromaService.getOrCreateCollection("workspace");

        const files = await findTypeScriptFiles(workspacePath);
        outputChannel.appendLine(`Found ${files.length} TypeScript files`);
        files.forEach((f) =>
          outputChannel.appendLine(`  - ${path.relative(workspacePath, f)}`)
        );

        let indexed = 0;
        let totalChunks = 0;

        // Process each file
        for (const file of files) {
          progress.report({
            increment: (1 / files.length) * 100,
            message: `Processing ${path.basename(file)}...`,
          });

          try {
            const chunks = await indexer.chunkFile(file);
            if (chunks.length > 0) {
              await chromaService.addChunks(chunks);
              totalChunks += chunks.length;
              indexed++;
              outputChannel.appendLine(
                `  ✓ ${path.basename(file)}: ${chunks.length} chunks`
              );
            } else {
              outputChannel.appendLine(
                `  ⏭ ${path.basename(file)}: no chunks extracted`
              );
            }
          } catch (error) {
            outputChannel.appendLine(`  ✗ ${path.basename(file)}: ${error}`);
          }
        }

        indexer.dispose();

        outputChannel.appendLine(
          `Indexing complete! Processed ${indexed} files, created ${totalChunks} chunks`
        );

        vscode.window.showInformationMessage(
          `Indexed ${indexed} files (${totalChunks} chunks)`
        );
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : String(error);
        outputChannel.appendLine(`Indexing error: ${errorMessage}`);
        vscode.window.showErrorMessage(`Indexing failed: ${errorMessage}`);
      }
    }
  );
}

async function findTypeScriptFiles(workspacePath: string): Promise<string[]> {
  const files: string[] = [];
  const excludeDirs = new Set([
    "node_modules",
    "dist",
    "out",
    ".git",
    "coverage",
  ]);

  function walk(dir: string) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);

      if (entry.isDirectory()) {
        if (!excludeDirs.has(entry.name)) {
          walk(fullPath);
        }
      } else if (entry.isFile()) {
        // Include .ts and .tsx, but exclude .d.ts declaration files
        if (
          (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")) &&
          !entry.name.endsWith(".d.ts")
        ) {
          files.push(fullPath);
        }
      }
    }
  }

  walk(workspacePath);
  return files;
}

function getWebviewContent(
  webview: vscode.Webview,
  extensionUri: vscode.Uri
): string {
  const scriptUri = webview.asWebviewUri(
    vscode.Uri.joinPath(extensionUri, "dist", "webview", "index.js")
  );

  const styleUri = webview.asWebviewUri(
    vscode.Uri.joinPath(extensionUri, "dist", "webview", "index.css")
  );

  const nonce = getNonce();

  return `<!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource} 'unsafe-inline'; script-src 'nonce-${nonce}';">
      <link href="${styleUri}" rel="stylesheet">
      <title>Code Search Agent</title>
    </head>
    <body>
      <div id="root"></div>
      <script nonce="${nonce}" src="${scriptUri}"></script>
    </body>
    </html>`;
}

function getNonce(): string {
  let text = "";
  const possible =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  for (let i = 0; i < 32; i++) {
    text += possible.charAt(Math.floor(Math.random() * possible.length));
  }
  return text;
}

export function deactivate() {
  outputChannel.appendLine("Code Search Agent extension deactivated");
}
