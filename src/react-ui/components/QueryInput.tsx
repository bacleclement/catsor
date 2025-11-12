/**
 * Query Input Component
 * 
 * Provides the text input and submit button for user queries.
 */

import React from 'react';

interface QueryInputProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  loading: boolean;
  disabled?: boolean;
}

const QueryInput: React.FC<QueryInputProps> = ({
  value,
  onChange,
  onSubmit,
  loading,
  disabled,
}) => {
  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      onSubmit();
    }
  };

  return (
    <div className="chat-input-container">
      <div className="chat-input-wrapper">
        <input
          type="text"
          className="chat-input"
          placeholder="Ask anything about your codebase..."
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyPress={handleKeyPress}
          disabled={loading || disabled}
        />
        <button
          className="chat-send-button"
          onClick={onSubmit}
          disabled={loading || disabled || !value.trim()}
          aria-label="Send message"
        >
          {loading ? (
            <span className="spinner">⟳</span>
          ) : (
            <span className="send-icon">➤</span>
          )}
        </button>
      </div>
    </div>
  );
};

export default QueryInput;

