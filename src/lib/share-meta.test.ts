import { beforeEach, expect, it } from "vitest";
import { applyStoreShareMeta } from "./share-meta";

beforeEach(() => { document.head.innerHTML = ""; });

it("replaces a default image with explicit empty preview declarations", () => {
  document.head.innerHTML = '<meta property="og:image" content="https://api.openverse.org/v1/images/81637e48-f79c-4ddc-89ae-e14b99af1593/thumb/"><meta name="twitter:image" content="https://api.openverse.org/v1/images/81637e48-f79c-4ddc-89ae-e14b99af1593/thumb/">';
  applyStoreShareMeta({ title: "Bill from PUNJABI GHAR", description: "Bill" });
  expect(document.querySelector('meta[property="og:image"]')?.getAttribute("content")).toBe("");
  expect(document.querySelector('meta[name="twitter:image"]')?.getAttribute("content")).toBe("");
  expect(document.querySelector('meta[name="twitter:card"]')?.getAttribute("content")).toBe("summary");
});
