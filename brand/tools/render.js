const fs = require("fs");
const path = require("path");
const { Resvg } = require("@resvg/resvg-js");

const brand = process.argv[2];
const out = path.join(brand, "png");
fs.mkdirSync(out, { recursive: true });

function render(svg, width, file) {
  const png = new Resvg(svg, { fitTo: { mode: "width", value: width } }).render().asPng();
  fs.writeFileSync(path.join(out, file), png);
  return file;
}

function read(name) {
  return fs.readFileSync(path.join(brand, name), "utf8");
}

const made = [
  render(read("chatnote-logo.svg"), 1200, "chatnote-logo.png"),
  render(read("chatnote-logo-dark.svg"), 1200, "chatnote-logo-dark.png"),
  render(read("chatnote-mark.svg"), 512, "chatnote-mark-512.png"),
  render(read("chatnote-icon.svg"), 512, "chatnote-icon-512.png"),
  render(read("chatnote-icon.svg"), 192, "chatnote-icon-192.png"),
  render(read("chatnote-icon-maskable.svg"), 512, "chatnote-icon-maskable-512.png"),
  render(read("chatnote-icon.svg"), 64, "chatnote-favicon-64.png")
];

function inner(svg) {
  return svg.replace(/^<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "").replace(/<title>.*?<\/title>/, "");
}

function viewBox(svg) {
  return svg.match(/viewBox="([^"]+)"/)[1].split(" ").map(Number);
}

function place(svg, x, y, width) {
  const [, , w, h] = viewBox(svg);
  const scale = width / w;
  return { body: `<g transform="translate(${x} ${y}) scale(${scale})">${inner(svg)}</g>`, height: h * scale };
}

const logo = read("chatnote-logo.svg");
const logoDark = read("chatnote-logo-dark.svg");
const parts = [
  `<rect width="1400" height="900" fill="#faf8f3"/>`,
  `<rect x="0" y="450" width="1400" height="450" fill="#16213a"/>`,
  place(logo, 120, 150, 760).body,
  place(logoDark, 120, 600, 760).body,
  place(read("chatnote-icon.svg"), 1000, 110, 260).body,
  place(read("chatnote-mark-dark.svg"), 1050, 585, 180).body
];
const sheet = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1400 900">${parts.join("")}</svg>`;
made.push(render(sheet, 1400, "chatnote-planche.png"));
console.log(made.join("\n"));
