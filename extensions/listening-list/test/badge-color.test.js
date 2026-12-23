const test = require("node:test");
const assert = require("node:assert/strict");
const { llLuminance, llNeedsFallback } = require("../listening-list.js");

const rgb = (hex) => `rgb(${hex.match(/../g).map((part) => parseInt(part, 16)).join(", ")})`;

test("reads the formats browsers compute", () => {
  assert.equal(llLuminance("rgb(0, 0, 0)"), 0);
  assert.equal(llLuminance("rgb(255, 255, 255)"), 1);
  assert.equal(llLuminance("rgba(255, 255, 255, 1)"), 1);
  assert.equal(llLuminance("color(srgb 1 1 1)"), 1);
  assert.equal(llLuminance("color(srgb 0 0 0 / 1)"), 0);
});

test("does not guess at see-through or unfamiliar colours", () => {
  for (const color of ["rgba(0, 0, 0, 0)", "rgba(0, 0, 0, 0.5)", "color(srgb 0 0 0 / 0.5)", "color(display-p3 1 1 1)", "oklch(0.5 0.1 20)", "color(srgb none 0 0)", ""]) {
    assert.equal(llLuminance(color), null, color);
  }
});

// Button and background colours measured in the client.
test("falls back where the theme's button colour is too faint", () => {
  const faint = {
    "Dribbblish white": ["ff8367", "000000", "fff9f4"],
    "Comfy rose-pine-dawn": ["d7827e", "575279", "fffaf3"],
    "Catppuccin latte": ["8c8fa1", "4c4f69", "eff1f5"],
    "Default Dynamic": ["6d1c21", "ffffff", "0a0a0a"],
    "WMPotify light": ["00befd", "000000", "eef3fa"],
    "Fluent light": ["ffffff", "000000", "f9f9f9"],
  };
  for (const [theme, colors] of Object.entries(faint)) assert.equal(llNeedsFallback(...colors.map(rgb)), true, theme);
});

test("keeps a button colour that can be seen", () => {
  const visible = {
    "no theme": ["1db954", "ffffff", "121212"],
    "Sleek Nord, just above the limit": ["5e81ac", "eceff4", "2e3440"],
    "Bloom light": ["006bba", "000000", "f9f9f9"],
    "Fluent dark": ["ffffff", "ffffff", "272727"],
  };
  for (const [theme, colors] of Object.entries(visible)) assert.equal(llNeedsFallback(...colors.map(rgb)), false, theme);
});

test("keeps the button colour when the fallback is no better or a colour is unknown", () => {
  assert.equal(llNeedsFallback(rgb("777777"), rgb("666666"), rgb("555555")), false);
  assert.equal(llNeedsFallback(rgb("ffffff"), rgb("000000"), "rgba(255, 255, 255, 0.5)"), false);
});
