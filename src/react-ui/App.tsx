/**
 * Main App Component
 * 
 * The root component of the webview UI. Manages state and communication
 * with the VS Code extension backend.
 */

import React, { useState, useEffect } from 'react';
import QueryInput from './components/QueryInput';
import PlanView from './components/PlanView';
import ResultView from './components/ResultView';
import StatusBar from './components/StatusBar';

// Type definitions for VS Code webview API
interface VsCodeApi {
  postMessage(message: any): void;
  getState(): any;
  setState(state: any): void;
}

declare global {
  interface Window {
    acquireVsCodeApi(): VsCodeApi;
  }
}

// Get VS Code API instance (singleton)
const vscode = window.acquireVsCodeApi();

export interface Plan {
  query: string;
  steps: Array<{
    id: string;
    title: string;
    description: string;
    status: 'pending' | 'in_progress' | 'completed' | 'failed';
    result?: {
      status: 'success' | 'failed' | 'timeout';
      summary: string;
      toolCalls: Array<{
        name: string;
        args: unknown;
        result: unknown;
      }>;
    };
  }>;
  finalAnswer?: string;
}

const App: React.FC = () => {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [answer, setAnswer] = useState<string>('');
  const [chromaConnected] = useState<boolean>(true); // Always connected with Chroma Cloud
  const [error, setError] = useState<string | null>(null);

  // Listen for messages from the extension
  useEffect(() => {
    const messageHandler = (event: MessageEvent) => {
      const message = event.data;

      switch (message.type) {
        case 'STEP_UPDATE':
          setPlan(message.plan);
          break;

        case 'QUERY_RESULT':
          setPlan(message.data.plan);
          setAnswer(message.data.answer);
          setLoading(false);
          setError(null);
          break;

        case 'ERROR':
          setError(message.error);
          setLoading(false);
          break;

        case 'INDEX_COMPLETE':
          alert(message.message);
          break;
      }
    };

    window.addEventListener('message', messageHandler);

    return () => window.removeEventListener('message', messageHandler);
  }, []);

  const handleSubmitQuery = () => {
    if (!query.trim()) {
      return;
    }

    setLoading(true);
    setError(null);
    setPlan(null);
    setAnswer('');

    vscode.postMessage({
      type: 'QUERY',
      query: query.trim(),
    });

    setQuery('');
  };

  const handleIndexRepo = () => {
    vscode.postMessage({ type: 'INDEX' });
  };

  return (
    <div className="app">
      <header className="header">
        <h1>🔍 Code Search Agent</h1>
        <p className="subtitle">Ask natural language questions about your codebase</p>
      </header>

      <StatusBar
        chromaConnected={chromaConnected}
        onIndexClick={handleIndexRepo}
      />

      <main className="main-content">
        {!plan && !loading && !error && (
          <div className="welcome-chat">
            <div className="welcome-icon">🔍</div>
            <h2>Ask me anything about your codebase</h2>
            <div className="example-questions">
              <p>Try asking:</p>
              <div className="question-chip">"How does authentication work?"</div>
              <div className="question-chip">"Show me the UserService class"</div>
              <div className="question-chip">"Where are API routes defined?"</div>
            </div>
          </div>
        )}

        {/* Chat Messages */}
        <div className="chat-messages">
          {error && (
            <div className="message-error">
              <div className="error-icon">⚠️</div>
              <div className="error-content">
                <strong>Error</strong>
                <p>{error}</p>
              </div>
            </div>
          )}

          {(plan || loading) && (
            <>
              {/* User Message */}
              <div className="message message-user">
                <div className="message-content">
                  {query}
                </div>
              </div>

              {/* Agent Response */}
              <div className="message message-agent">
                {loading && !plan && (
                  <div className="thinking-loader">
                    <div className="thinking-dots">
                      <span></span>
                      <span></span>
                      <span></span>
                    </div>
                    <span className="thinking-text">Thinking...</span>
                  </div>
                )}

                {plan && (
                  <div className="message-content">
                    <PlanView plan={plan} />
                    {answer && <ResultView answer={answer} />}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        <QueryInput
          value={query}
          onChange={setQuery}
          onSubmit={handleSubmitQuery}
          loading={loading}
          disabled={false}
        />
      </main>

      <footer className="footer">
        <small>Educational demo - Code Search Agent powered by Chroma Cloud</small>
      </footer>
    </div>
  );
};

export default App;

