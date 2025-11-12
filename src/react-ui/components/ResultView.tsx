/**
 * Result View Component
 * 
 * Displays the final answer synthesized from all retrieval steps.
 * Shows code snippets and context in a readable format.
 */

import React from 'react';

interface ResultViewProps {
  answer: string;
}

const ResultView: React.FC<ResultViewProps> = ({ answer }) => {
  // Simple markdown-like rendering
  const renderAnswer = (text: string) => {
    const lines = text.split('\n');
    const elements: React.ReactNode[] = [];
    let inCodeBlock = false;
    let codeLines: string[] = [];
    let codeLanguage = '';

    lines.forEach((line, idx) => {
      if (line.startsWith('```')) {
        if (inCodeBlock) {
          // End code block
          elements.push(
            <pre key={`code-${idx}`} className="code-block">
              <code className={`language-${codeLanguage}`}>
                {codeLines.join('\n')}
              </code>
            </pre>
          );
          codeLines = [];
          codeLanguage = '';
          inCodeBlock = false;
        } else {
          // Start code block
          codeLanguage = line.slice(3).trim();
          inCodeBlock = true;
        }
      } else if (inCodeBlock) {
        codeLines.push(line);
      } else if (line.startsWith('## ')) {
        elements.push(
          <h2 key={`h2-${idx}`} className="result-heading">
            {line.slice(3)}
          </h2>
        );
      } else if (line.startsWith('### ')) {
        elements.push(
          <h3 key={`h3-${idx}`} className="result-subheading">
            {line.slice(4)}
          </h3>
        );
      } else if (line.startsWith('**') && line.includes(':**')) {
        // Handle bold labels (like "Relevance:", "Lines:", etc.)
        const match = line.match(/\*\*(.+?):\*\*\s*(.+)/);
        if (match) {
          elements.push(
            <div key={`label-${idx}`} className="result-label">
              <strong>{match[1]}:</strong> <span>{match[2]}</span>
            </div>
          );
        } else {
          elements.push(
            <p key={`p-${idx}`} className="result-paragraph">
              {line.replace(/\*\*/g, '')}
            </p>
          );
        }
      } else if (line.startsWith('---')) {
        elements.push(<hr key={`hr-${idx}`} />);
      } else if (line.trim()) {
        elements.push(
          <p key={`p-${idx}`} className="result-paragraph">
            {line}
          </p>
        );
      }
    });

    return elements;
  };

  return (
    <div className="result-view">
      <h2>💡 Answer</h2>
      <div className="result-content">{renderAnswer(answer)}</div>
    </div>
  );
};

export default ResultView;

