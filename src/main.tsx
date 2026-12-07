import ReactDOM from "react-dom/client";
import App from "./App";
import { initAnalytics, initPwaTracking } from "@/services/analytics";
import { registerServiceWorker } from "@/registerServiceWorker";
import "./index.css";

void initAnalytics();
initPwaTracking();
registerServiceWorker();

ReactDOM.createRoot(document.getElementById("root")).render(
  <App />
);