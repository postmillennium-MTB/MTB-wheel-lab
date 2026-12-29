// Rebuilds the deployable single-file index.html from source.
// Usage: npm run build  (writes ./dist/index.html)
import * as esbuild from "esbuild";
import { mkdirSync, writeFileSync } from "node:fs";

const HTML_HEAD = `<!DOCTYPE html>
<!-- © 2026 Post Millennium Renaissance. All rights reserved. Patent documents and third-party images are not covered. See LICENSE. https://www.postmillenniumrenaissance.com/ -->
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Wheel Strength Lab — Post Millennium Renaissance</title>
  <meta name="description" content="148mm Boost vs. 157mm Super Boost hub comparison using Ford's Mode Matrix — across Compare, Simulation, and Deep Dive tabs.">
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body { background: #E8E6EA; }
    #root { min-height: 100vh; }
  </style>
<style>/* PMR rights notice. Colors come from the page, so every theme works. Link tap areas are expanded to 40px by ::after. */
.pmr-license{box-sizing:border-box;position:relative;z-index:1;clear:both;width:100%;margin:24px 0 0;padding:10px 16px 14px;border-top:1px solid rgba(128,128,128,.35);background:transparent;color:inherit;font-family:"Space Grotesk",system-ui,sans-serif;font-size:12px;line-height:20px;text-align:center;letter-spacing:normal;text-transform:none}
.pmr-license p{margin:0 auto;padding:0;max-width:none;font:inherit;color:inherit}
.pmr-license a{position:relative;display:inline;color:inherit;text-decoration:underline}
.pmr-license a::after{content:"";position:absolute;left:-6px;right:-6px;top:-10px;bottom:-10px}</style>
</head>
<body>
  <div id="root"></div>
  <script>
`;

const HTML_TAIL = `
  </script>
<div class="pmr-license"><p>&copy; 2026 <a href="https://www.postmillenniumrenaissance.com/" target="_top">Post Millennium Renaissance</a>. All rights reserved. Patent documents and third-party images are not covered. The wheel model follows Matthew Ford&rsquo;s <a href="https://github.com/dashdotrobot/bike-wheel-calc" target="_blank" rel="noopener noreferrer">bike-wheel-calc</a>, which keeps its own license.</p></div>
</body>
</html>
`;

async function build() {
  const result = await esbuild.build({
    entryPoints: ["src/index.jsx"],
    bundle: true,
    format: "iife",
    minify: true,
    target: ["es2020"],
    write: false,
    logLevel: "info",
  });

  const js = result.outputFiles[0].text;
  mkdirSync("dist", { recursive: true });
  writeFileSync("dist/index.html", HTML_HEAD + js + HTML_TAIL);
  console.log("Built dist/index.html (" + (js.length / 1024).toFixed(1) + " KB of JS)");
}

build().catch((err) => {
  console.error(err);
  process.exit(1);
});
