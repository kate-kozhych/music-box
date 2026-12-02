/// <reference types="node" />

import { readFileSync } from "node:fs";
import { join } from "node:path";

const css = readFileSync(join(__dirname, "tokens.css"), "utf8");

function token(name: string): string {
  const match = new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, "i").exec(css);
  if (match?.[1] === undefined) {
    throw new Error(`missing token ${name}`);
  }
  return match[1];
}

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255);
  const [r = 0, g = 0, b = 0] = channels.map((c) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(foreground: string, background: string): number {
  const [light, dark] = [luminance(token(foreground)), luminance(token(background))].sort(
    (a, b) => b - a,
  );
  return ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05);
}

const SURFACES = ["color-bg", "color-surface", "color-surface-raised", "color-surface-overlay"];

test.each(SURFACES)("NFR-055 text tokens reach 4.5:1 on %s", (surface) => {
  for (const text of ["color-text", "color-text-muted", "color-text-subtle", "color-accent"]) {
    expect(contrast(text, surface)).toBeGreaterThanOrEqual(4.5);
  }
});

test("NFR-055 the primary button label reaches 4.5:1", () => {
  expect(contrast("color-accent-contrast", "color-accent")).toBeGreaterThanOrEqual(4.5);
});

test.each(SURFACES)("NFR-055 focus and field borders reach 3:1 on %s", (surface) => {
  expect(contrast("color-focus", surface)).toBeGreaterThanOrEqual(3);
  expect(contrast("color-danger", surface)).toBeGreaterThanOrEqual(3);
});

test("the light paper theme is not shipped", () => {
  expect(css).not.toMatch(/data-theme="light"/);
});

function hslToHex(hue: number, saturation: number, lightness: number): string {
  const s = saturation / 100;
  const l = lightness / 100;
  const k = (n: number) => (n + hue / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const channel = (n: number) =>
    Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))));
  return `#${[0, 8, 4].map((n) => channel(n).toString(16).padStart(2, "0")).join("")}`;
}

function ratio(foreground: string, background: string): number {
  const [light, dark] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05);
}

test("NFR-055 sleeve label initials stay readable for every generated hue", () => {
  const sleeveCss = readFileSync(join(__dirname, "ui/coverArt.module.css"), "utf8");
  const match = /--label-colour: hsl\(var\(--sleeve-hue\) (\d+)% (\d+)%\)/.exec(sleeveCss);
  const ink = /\.label \{[^}]*\n {2}color: (#[0-9a-f]{6})/i.exec(sleeveCss)?.[1];
  expect(match).not.toBeNull();
  expect(ink).toBeDefined();
  const [, saturation = "0", lightness = "0"] = match ?? [];
  const worst = Math.min(
    ...Array.from({ length: 360 }, (_, hue) =>
      ratio(ink ?? "#ffffff", hslToHex(hue, Number(saturation), Number(lightness))),
    ),
  );

  expect(worst).toBeGreaterThanOrEqual(4.5);
});

test("buttons and navigation use restrained shapes rather than pills and curved underlines", () => {
  const read = (path: string) => readFileSync(join(__dirname, path), "utf8");
  const radius = /--radius-control:\s*(\d+)px/.exec(css)?.[1];
  expect(Number(radius)).toBeGreaterThanOrEqual(6);
  expect(Number(radius)).toBeLessThanOrEqual(8);
  expect(read("ui/button.module.css")).toMatch(
    /\.button \{[^}]*border-radius: var\(--radius-control\)/,
  );
  expect(read("ui/button.module.css")).not.toMatch(/radius-pill/);
  const layout = read("../app/layout/layout.module.css");
  const navLink = /\.navLink \{[^}]*\}/.exec(layout)?.[0] ?? "";
  expect(navLink).not.toMatch(/border-radius/);
  expect(layout).toMatch(/\.navLink\.active::after \{[^}]*height: 2px/);
  expect(layout).not.toMatch(/inset 0 -2px 0 var\(--color-accent\)/);
  expect(read("ui/button.module.css")).toMatch(/min-height: var\(--target-min\)/);
});

test("NFR-052 focused controls scroll clear of the sticky header and mobile bottom bar", () => {
  expect(css).toMatch(/html \{[^}]*scroll-padding-top: calc\(var\(--header-height\)/);
  expect(css).toMatch(/html \{[^}]*scroll-padding-bottom: calc\(var\(--bottom-nav-height\)/);
});

test.each([
  ["../features/feed/feed.module.css", ".open"],
  ["../features/reviews/reviews.module.css", ".more"],
])("NFR-055 text links in %s %s are at least 24 px tall", (path, selector) => {
  const source = readFileSync(join(__dirname, path), "utf8");
  const rule = new RegExp(`\\${selector} \\{[^}]*\\}`).exec(source)?.[0] ?? "";
  expect(rule).toMatch(/min-height: 24px/);
});

test.each([
  ["../features/diary/diary.module.css", ".choice input"],
  ["../features/settings/settings.module.css", ".checkRow input"],
])("NFR-055 native choices in %s %s are 24 px and never shrink", (path, selector) => {
  const source = readFileSync(join(__dirname, path), "utf8");
  const rule = new RegExp(`\\${selector} \\{[^}]*\\}`).exec(source)?.[0] ?? "";
  expect(rule).toMatch(/width: 1\.5rem/);
  expect(rule).toMatch(/height: 1\.5rem/);
  expect(rule).toMatch(/flex-shrink: 0/);
});

test("NFR-050 hidden diary dates stay inside their truncated title", () => {
  const source = readFileSync(join(__dirname, "../features/diary/diary.module.css"), "utf8");
  expect(/\.entryTitle \{[^}]*\}/.exec(source)?.[0]).toMatch(/position: relative/);
});
