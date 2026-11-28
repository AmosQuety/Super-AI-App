import React from "react";
import ReactDOM from "react-dom/client";
import "./src/utils/quietConsole";
import App from "./App";
import client from "./src/lib/apolloClient";
import "./index.css";
import { ApolloProvider } from "@apollo/client/react";
import ErrorMonitor from "./src/lib/ErrorMonitor";
import { reloadWhenIdle } from './src/utils/updateReload';

const rootElement = document.getElementById("root")!;
// Init Sentry
ErrorMonitor.init();
const root = ReactDOM.createRoot(rootElement);

root.render(
  <React.StrictMode>
    <ApolloProvider client={client}>
      <App />
    </ApolloProvider>
  </React.StrictMode>
);
// Register Service Worker for PWA (Phase 4)
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').then(reg => {
       reg.onupdatefound = () => {
          const installingWorker = reg.installing;
          if (installingWorker) {
            installingWorker.onstatechange = () => {
              if (installingWorker.state === 'installed' && navigator.serviceWorker.controller) {
                 // A new version is ready; reload at a quiet moment, not in the middle of typing.
                 reloadWhenIdle();
              }
            };
          }
       };
    }).catch(() => {});
  });
}
