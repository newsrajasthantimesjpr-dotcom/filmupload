import { act, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BackToTop } from "./BackToTop";

function scrollTo(y: number): void {
  act(() => {
    Object.defineProperty(window, "scrollY", { value: y, configurable: true });
    window.dispatchEvent(new Event("scroll"));
  });
}

describe("BackToTop", () => {
  beforeEach(() => {
    window.scrollTo = vi.fn();
    scrollTo(0);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("stays hidden until the page is scrolled past the threshold", () => {
    render(<BackToTop />);
    expect(screen.queryByRole("button", { name: "Back to top" })).toBeNull();

    scrollTo(400);
    expect(screen.queryByRole("button", { name: "Back to top" })).toBeNull();
  });

  it("appears once the page is scrolled past the threshold", () => {
    render(<BackToTop />);
    scrollTo(401);
    expect(
      screen.getByRole("button", { name: "Back to top" }),
    ).toBeInTheDocument();
  });

  it("scrolls smoothly to the top when clicked", () => {
    render(<BackToTop />);
    scrollTo(800);

    act(() => {
      screen.getByRole("button", { name: "Back to top" }).click();
    });

    expect(window.scrollTo).toHaveBeenCalledWith({
      top: 0,
      behavior: "smooth",
    });
  });

  it("hides again when scrolling back up", async () => {
    render(<BackToTop />);
    scrollTo(800);
    expect(
      screen.getByRole("button", { name: "Back to top" }),
    ).toBeInTheDocument();

    scrollTo(0);
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Back to top" })).toBeNull(),
    );
  });

  it("removes its scroll listener on unmount", () => {
    const removeEventListener = vi.spyOn(window, "removeEventListener");
    render(<BackToTop />).unmount();
    expect(removeEventListener).toHaveBeenCalledWith(
      "scroll",
      expect.any(Function),
    );
  });
});
