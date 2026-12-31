import "@fontsource/caesar-dressing/latin-400.css";
import "@fontsource/spectral/latin-400.css";
import "@fontsource/spectral/latin-600.css";
import "./style.css";
import { render } from "preact";
import { App } from "./ui/app.tsx";

const root = document.getElementById("app");
if (!root) throw new Error("index.html has no #app");
render(<App />, root);
