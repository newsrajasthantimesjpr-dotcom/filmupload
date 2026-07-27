import { Blob as NodeBlob } from "node:buffer";
import "@testing-library/jest-dom/vitest";

// jsdom's Blob implementation lacks arrayBuffer(), which upload code relies on.
if (typeof new Blob([]).arrayBuffer !== "function") {
  globalThis.Blob = NodeBlob as unknown as typeof Blob;
}
