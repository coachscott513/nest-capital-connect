
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'
import { captureStaticSnapshot } from './lib/staticSnapshot'

const container = document.getElementById("root");
if (!container) {
  throw new Error("Root element not found");
}

// Keep the server-written profile/hub content before React replaces it.
captureStaticSnapshot();

const root = createRoot(container);
root.render(
  <StrictMode>
    <App />
  </StrictMode>
);
