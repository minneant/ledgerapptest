import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import TransactionModalFrame from "./TransactionModalFrame";

const originalViewport = window.visualViewport;

beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(() => {
  window.visualViewport = originalViewport;
  jest.useRealTimers();
});

test("keeps a focused note above the keyboard and restores the available height", () => {
  const viewport = new EventTarget();
  Object.assign(viewport, { height: 800, offsetTop: 0 });
  window.visualViewport = viewport;
  const { container, unmount } = render(
    <TransactionModalFrame><input aria-label="Note" /></TransactionModalFrame>
  );
  const frame = container.querySelector(".transaction-modal-viewport");
  const content = container.querySelector(".modal-content");
  const note = screen.getByRole("textbox");
  content.getBoundingClientRect = () => ({ top: 40, bottom: 360 });
  note.getBoundingClientRect = () => ({ top: 500, bottom: 540 });

  expect(frame.style.height).toBe("800px");
  act(() => note.focus());
  viewport.height = 380;
  viewport.offsetTop = 20;
  act(() => {
    viewport.dispatchEvent(new Event("resize"));
    jest.runOnlyPendingTimers();
  });
  expect(frame.style.height).toBe("380px");
  expect(frame.style.top).toBe("20px");
  expect(content.scrollTop).toBe(196);

  act(() => note.blur());
  viewport.height = 800;
  viewport.offsetTop = 0;
  act(() => {
    viewport.dispatchEvent(new Event("resize"));
    jest.runOnlyPendingTimers();
  });
  expect(frame.style.height).toBe("800px");
  expect(frame.style.top).toBe("0px");

  const removeListener = jest.spyOn(viewport, "removeEventListener");
  unmount();
  expect(removeListener).toHaveBeenCalledWith("resize", expect.any(Function));
  expect(removeListener).toHaveBeenCalledWith("scroll", expect.any(Function));
});

test("does not move an already visible field on focus", () => {
  const { container } = render(
    <TransactionModalFrame><input aria-label="Note" /></TransactionModalFrame>
  );
  const content = container.querySelector(".modal-content");
  const note = screen.getByRole("textbox");
  content.getBoundingClientRect = () => ({ top: 20, bottom: 380 });
  note.getBoundingClientRect = () => ({ top: 250, bottom: 290 });
  act(() => {
    note.focus();
    jest.runOnlyPendingTimers();
  });
  expect(content.scrollTop).toBe(0);
});

test("falls back to the window height without VisualViewport", () => {
  window.visualViewport = undefined;
  const { container } = render(<TransactionModalFrame>Form</TransactionModalFrame>);
  act(() => {
    fireEvent(window, new Event("resize"));
    jest.runOnlyPendingTimers();
  });
  const frame = container.querySelector(".transaction-modal-viewport");
  expect(frame.style.height).toBe(`${window.innerHeight}px`);
  expect(frame.style.top).toBe("0px");
});
