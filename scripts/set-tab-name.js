// Change only the generated HTML title, leaving the shared React app untouched.
process.env.NODE_ENV = "production";
require("react-scripts/config/env");

const fs = require("fs");
const path = require("path");
const title = (process.env.TAB_NAME || "").trim() || "MM_Ledger";
const escaped = title.replace(/[&<>"']/g, (character) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[character]);

const htmlPath = path.resolve(process.env.BUILD_PATH || "build", "index.html");
const html = fs.readFileSync(htmlPath, "utf8");
const titleTag = /<title>[^<]*<\/title>/gi;
if ((html.match(titleTag) || []).length !== 1) {
  throw new Error("Expected exactly one HTML title in the built index.html");
}
fs.writeFileSync(htmlPath, html.replace(titleTag, () => "<title>" + escaped + "</title>"));
