/**
 * React Webview Entry Point
 * 
 * Initializes the React application inside VS Code's webview.
 * Uses VS Code's webview API for communication with the extension.
 */

import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles.css';

const root = ReactDOM.createRoot(document.getElementById('root')!);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

