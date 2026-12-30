import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import AccountManageView from "./AccountManageView";

test("dragging reorders only the same group and preserves fixed VAT accounts on save", async () => {
  const entries = [["01.식비", "비용", 1], ["02.여비", "비용", 2], ["001.매출", "수입", 1],
    ["98.부가세매입세액", "자본", 98], ["99.부가세매출세액", "자본", 99]];
  const data = entries.map(([name, type, order]) => ({ name, type, order, displayName: name.split(".")[1], vatApplicable: "" }));
  const originalFetch = global.fetch;
  const originalHitTest = document.elementFromPoint;
  global.fetch = jest.fn(async (_, options) => ({ ok: true, json: async () => options ? { status: "success" } : data }));
  try {
    render(<AccountManageView webAppUrl="/mock" />);
    const grip = await screen.findByRole("button", { name: "식비 순서 이동" });
    grip.setPointerCapture = jest.fn();
    const dragTo = name => {
      document.elementFromPoint = () => screen.getByRole("button", { name });
      // jsdom does not provide PointerEvent.
      for (const event of ["pointerdown", "pointermove", "pointerup"]) {
        fireEvent(grip, new MouseEvent(event, { bubbles: true, button: 0 }));
      }
    };
    dragTo("매출 순서 이동");
    dragTo("여비 순서 이동");
    const costs = screen.getByRole("heading", { name: /비용/ }).closest("section");
    expect(within(costs).getAllByLabelText("계정명").map(input => input.value)).toEqual(["여비", "식비"]);
    expect(screen.getAllByText("순서 1 → 2")).toHaveLength(1);
    expect(grip.closest("[data-row-id]")).toHaveAttribute("data-change", "순서 1 → 2");
    const shifted = screen.getByRole("button", { name: "여비 순서 이동" }).closest("[data-row-id]");
    expect(shifted).not.toHaveAttribute("data-change");
    fireEvent.click(within(shifted).getByText("위 삽입"));
    const added = screen.getByText("신규").closest("[data-row-id]");
    fireEvent.click(within(added).getByText("삭제"));
    expect(screen.queryByLabelText("삭제 예정 계정")).toBeNull();
    const fixed = screen.getByRole("heading", { name: "부가세 계정" }).closest("section");
    expect(within(fixed).queryByRole("button")).toBeNull();
    expect(fixed.querySelector("input,select")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "전체 저장" }));
    await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(3));
    fireEvent.click(within(screen.getByRole("button", { name: "식비 순서 이동" }).closest("[data-row-id]")).getByText("삭제"));
    expect(screen.getByLabelText("삭제 예정 계정")).toHaveTextContent("01.식비 삭제 예정");
    const payload = JSON.parse(new URLSearchParams(global.fetch.mock.calls[1][1].body).get("data"));
    expect(payload.accounts.map(r => [r.originalName, r.order])).toEqual([
      ["001.매출", 1], ["02.여비", 1], ["01.식비", 2], ["98.부가세매입세액", 98], ["99.부가세매출세액", 99],
    ]);
  } finally {
    global.fetch = originalFetch;
    document.elementFromPoint = originalHitTest;
  }
});
