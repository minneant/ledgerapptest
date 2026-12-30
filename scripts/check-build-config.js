// Load the same production environment files as react-scripts build.
process.env.NODE_ENV = "production";
require("react-scripts/config/env");

const endpoint = process.env.REACT_APP_WEB_APP_URL || "";
if (!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(endpoint)) {
  console.error("Set REACT_APP_WEB_APP_URL to the deployed Apps Script /exec URL.");
  process.exitCode = 1;
}
