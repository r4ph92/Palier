import { describe, expect, it } from "vitest";
import { SPOT_CATEGORIES } from "@palier/shared-types/lots";
import type { VehicleNeeds } from "../../src/domain/vehicles/VehicleRepository.ts";
import {
  isInCategory,
  spotFits,
  type SpotFlags,
} from "../../src/domain/spots/spotCategories.ts";

const NO_FLAG: SpotFlags = {
  isEv: false,
  isAccessible: false,
  isOversize: false,
};

function categoriesOf(flags: SpotFlags): string[] {
  return SPOT_CATEGORIES.filter((category) => isInCategory(flags, category));
}

describe("isInCategory", () => {
  it.each([
    ["no flag", NO_FLAG, ["standard"]],
    ["electric", { ...NO_FLAG, isEv: true }, ["electric"]],
    ["accessible", { ...NO_FLAG, isAccessible: true }, ["accessible"]],
    ["oversize", { ...NO_FLAG, isOversize: true }, ["oversize"]],
    [
      "electric and accessible",
      { ...NO_FLAG, isEv: true, isAccessible: true },
      ["electric", "accessible"],
    ],
    [
      "accessible and oversize",
      { ...NO_FLAG, isAccessible: true, isOversize: true },
      ["accessible", "oversize"],
    ],
    [
      "all three flags",
      { isEv: true, isAccessible: true, isOversize: true },
      ["electric", "accessible", "oversize"],
    ],
  ])("puts a spot with %s in %j", (_case, flags, expected) => {
    expect(categoriesOf(flags)).toEqual(expected);
  });
});

describe("spotFits", () => {
  type FitCase = [string, [VehicleNeeds, SpotFlags], boolean];
  const STANDARD_VEHICLE: VehicleNeeds = {
    isElectric: false,
    hasAccessiblePermit: false,
    isOversize: false,
  };

  it.each<FitCase>([
    [
      "a standard vehicle on an unflagged spot",
      [STANDARD_VEHICLE, NO_FLAG],
      true,
    ],
    [
      "a standard vehicle on an electric spot",
      [STANDARD_VEHICLE, { ...NO_FLAG, isEv: true }],
      false,
    ],
    [
      "an electric vehicle on an electric spot",
      [
        { ...STANDARD_VEHICLE, isElectric: true },
        { ...NO_FLAG, isEv: true },
      ],
      true,
    ],
    [
      "a standard vehicle on an accessible spot",
      [STANDARD_VEHICLE, { ...NO_FLAG, isAccessible: true }],
      false,
    ],
    [
      "a permit holder on an accessible spot",
      [
        { ...STANDARD_VEHICLE, hasAccessiblePermit: true },
        { ...NO_FLAG, isAccessible: true },
      ],
      true,
    ],
    [
      "a permit holder on an electric and accessible spot",
      [
        { ...STANDARD_VEHICLE, hasAccessiblePermit: true },
        { ...NO_FLAG, isEv: true, isAccessible: true },
      ],
      false,
    ],
    [
      "a standard vehicle on an oversize spot",
      [STANDARD_VEHICLE, { ...NO_FLAG, isOversize: true }],
      true,
    ],
    [
      "an oversize vehicle on an unflagged spot",
      [{ ...STANDARD_VEHICLE, isOversize: true }, NO_FLAG],
      false,
    ],
    [
      "an oversize vehicle on an oversize spot",
      [
        { ...STANDARD_VEHICLE, isOversize: true },
        { ...NO_FLAG, isOversize: true },
      ],
      true,
    ],
  ])("fits for %s", (_case, [needs, flags], expected) => {
    expect(spotFits(needs, flags)).toBe(expected);
  });
});
