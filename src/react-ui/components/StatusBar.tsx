/**
 * Status Bar Component
 * 
 * Shows connection status to Chroma Cloud and provides quick actions.
 */

import React from 'react';

interface StatusBarProps {
  chromaConnected: boolean | null;
  onIndexClick: () => void;
}

const StatusBar: React.FC<StatusBarProps> = ({ chromaConnected, onIndexClick }) => {
  return (
    <div className="status-bar">
      <div className="status-indicator">
        <span className="status-dot status-connected"></span>
        <span className="status-text">Chroma Cloud</span>
      </div>
      <button
        className="index-button"
        onClick={onIndexClick}
      >
        <span className="button-icon">📚</span>
        <span className="button-text">Index Workspace</span>
      </button>
    </div>
  );
};

export default StatusBar;

