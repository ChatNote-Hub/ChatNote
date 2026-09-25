import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { AuthProvider } from "./context/AuthContext";
import { DirectoryProvider } from "./context/DirectoryContext";
import { MessagesProvider } from "./context/MessagesContext";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <DirectoryProvider>
          <MessagesProvider>
            <App />
          </MessagesProvider>
        </DirectoryProvider>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);
