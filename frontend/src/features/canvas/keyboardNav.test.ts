import { describe, expect, it } from "vitest";

import { arrowDirection, nextByDirection } from "./keyboardNav";

const points = [
  { id: "root", x: 0, y: 0 },
  { id: "right", x: 300, y: 10 },
  { id: "far-right", x: 600, y: 0 },
  { id: "up", x: 20, y: -250 },
  { id: "diag", x: 250, y: 400 },
];

describe("nextByDirection", () => {
  it("picks the nearest idea in the pressed direction, preferring ones straight ahead", () => {
    expect(nextByDirection(points, "root", "right")).toBe("right");
    expect(nextByDirection(points, "right", "right")).toBe("far-right");
    expect(nextByDirection(points, "root", "up")).toBe("up");
    expect(nextByDirection(points, "root", "down")).toBe("diag");
  });

  it("returns null when nothing lies that way", () => {
    expect(nextByDirection(points, "root", "left")).toBeNull();
    expect(nextByDirection(points, "missing", "right")).toBeNull();
  });
});

describe("arrowDirection", () => {
  it("maps arrow keys and ignores others", () => {
    expect(arrowDirection("ArrowLeft")).toBe("left");
    expect(arrowDirection("a")).toBeNull();
  });
});
