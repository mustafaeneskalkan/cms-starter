import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(() => {
  cleanup();
  // Tests of server code run without a DOM.
  if (typeof document === "undefined") return;
  document.cookie = "XSRF-TOKEN=; max-age=0";
});
