const fs = require("fs");
const path = require("path");
const { Resvg } = require("@resvg/resvg-js");

const [brand, target] = process.argv.slice(2);
fs.mkdirSync(target, { recursive: true });
const read = (name) => fs.readFileSync(path.join(brand, name), "utf8");
const jobs = [
  ["chatnote-icon.svg", 192, "icon-192.png"],
  ["chatnote-icon.svg", 512, "icon-512.png"],
  ["chatnote-icon-maskable.svg", 192, "icon-maskable-192.png"],
  ["chatnote-icon-maskable.svg", 512, "icon-maskable-512.png"],
  ["chatnote-icon-maskable.svg", 180, "apple-touch-icon.png"],
  ["chatnote-icon.svg", 64, "favicon.png"],
  ["chatnote-badge.svg", 96, "badge-96.png"]
];
for (const [source, width, file] of jobs) {
  const png = new Resvg(read(source), { fitTo: { mode: "width", value: width } }).render().asPng();
  fs.writeFileSync(path.join(target, file), png);
}
console.log(jobs.map((job) => job[2]).join(" "));
