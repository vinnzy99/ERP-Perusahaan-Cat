import test from "node:test";
import assert from "node:assert";
import { cansNeeded } from "./calc";
test("dibulatkan ke kaleng penuh", () => {
  assert.equal(cansNeeded(100, 10, 5), 2);
  assert.equal(cansNeeded(101, 10, 5), 3);
});
