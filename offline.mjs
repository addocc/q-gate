import { readFileSync, writeFileSync } from "node:fs";
const read = (file) => readFileSync("dist/" + file, "utf8");
const mime = { svg: "image/svg+xml", png: "image/png", woff2: "font/woff2" };
const html = read("index.html")
  .replace(
    /<script [^>]*src="([^"]+)"><\/script>/,
    (_, path) =>
      '<script type="module">' +
      read(path).replaceAll("</script", "<\\/script") +
      "</script>",
  )
  .replace(
    /<link rel="stylesheet" [^>]*href="([^"]+)">/,
    (_, path) => "<style>" + read(path) + "</style>",
  )
  .replace(
    /\/(?:assets\/)?[\w-]+\.(svg|png|woff2)\b/g,
    (path, ext) =>
      "data:" +
      mime[ext] +
      ";base64," +
      readFileSync("dist" + path).toString("base64"),
  );
writeFileSync("dist/Q-Gate.html", html);
