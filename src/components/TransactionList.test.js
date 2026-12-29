jest.mock("../ledgerApi", () => ({ getAccounts: async () => ({ data: [] }) }));
import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import TransactionList from "./TransactionList";

const transactions = [1, 2, 3].map((id) => ({
  id, date: "2026-09-01", type: "경비", amount: id * 1000,
  debitAccount: "비용.식비", creditAccount: "자산.은행", description: `적요 ${id}`, note: `메모 ${id}`,
}));
const success = () => ({ ok: true, json: async () => ({ status: "success" }) });
const originalFetch = global.fetch;
let refresh;
let edit;
let busyChange;

beforeEach(() => {
  global.fetch = jest.fn();
  refresh = jest.fn().mockResolvedValue(undefined);
  edit = jest.fn();
  busyChange = jest.fn();
});
afterEach(() => { global.fetch = originalFetch; });

function setup() {
  return render(<TransactionList date="2026-09-01" transactions={transactions} webAppUrl="/test-ledger" onEdit={edit} onRefresh={refresh} onBusyChange={busyChange} />);
}
function select(id) { fireEvent.click(screen.getByRole("checkbox", { name: `거래 ${id} 선택` })); }
function chooseDate() {
  fireEvent.click(screen.getByRole("button", { name: /^복사 \(/ }));
  fireEvent.change(screen.getByLabelText("대상 날짜"), { target: { value: "2026-10-02" } });
}

test("selection order is renumbered and cancel restores normal editing", () => {
  setup();
  fireEvent.click(screen.getByText("메모 1"));
  expect(edit).toHaveBeenCalledWith(1);
  edit.mockClear();
  fireEvent.click(screen.getByRole("button", { name: "선택복사" }));
  expect(screen.getByRole("button", { name: "복사" })).toBeDisabled();
  select(3); select(1); select(3); select(3);
  expect(screen.getByLabelText("복사 순서 1").closest("tr")).toHaveTextContent("메모 1");
  expect(screen.getByLabelText("복사 순서 2").closest("tr")).toHaveTextContent("메모 3");
  fireEvent.click(screen.getByText("메모 2"));
  expect(edit).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "취소" }));
  expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  expect(global.fetch).not.toHaveBeenCalled();
});

test("copies sequentially in click order without source IDs, blocks duplicate submission, refreshes once", async () => {
  let finishFirst;
  global.fetch.mockImplementationOnce(() => new Promise((resolve) => { finishFirst = resolve; })).mockResolvedValue(success());
  setup();
  fireEvent.click(screen.getByRole("button", { name: "선택복사" }));
  select(3); select(1);
  chooseDate();
  const form = screen.getByRole("dialog");
  fireEvent.submit(form);
  fireEvent.submit(form);
  expect(global.fetch).toHaveBeenCalledTimes(1);
  screen.getAllByRole("button", { name: "취소" }).forEach((button) => expect(button).toBeDisabled());
  const payload = (index) => JSON.parse(new URLSearchParams(global.fetch.mock.calls[index][1].body).get("data"));
  expect(payload(0)).toEqual({ date: "2026-10-02", type: "경비", amount: 3000, debitAccount: "비용.식비", creditAccount: "자산.은행", description: "적요 3", note: "메모 3" });
  expect(refresh).not.toHaveBeenCalled();
  await act(async () => finishFirst(success()));
  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("2건을 선택한 순서대로 복사했습니다"));
  expect(global.fetch).toHaveBeenCalledTimes(2);
  expect(payload(1).description).toBe("적요 1");
  expect(payload(1)).not.toHaveProperty("id");
  expect(refresh).toHaveBeenCalledTimes(1);
  expect(busyChange.mock.calls).toEqual([[true], [false]]);
});

test.each(["network", "server"])("stops on %s failure without retrying completed or uncertain writes", async (kind) => {
  global.fetch.mockResolvedValueOnce(success());
  if (kind === "network") global.fetch.mockRejectedValueOnce(new Error("연결 끊김"));
  else global.fetch.mockResolvedValueOnce({ ok: true, json: async () => ({ status: "error", message: "저장 실패" }) });
  setup();
  fireEvent.click(screen.getByRole("button", { name: "선택복사" }));
  select(2); select(3); select(1);
  chooseDate();
  fireEvent.click(screen.getByRole("button", { name: "복사 실행" }));
  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("1/3건 완료 확인 후 2번째 복사에서 중단"));
  expect(global.fetch).toHaveBeenCalledTimes(2);
  expect(refresh).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
});

test("canceling the date dialog keeps selection and sends nothing", () => {
  setup();
  fireEvent.click(screen.getByRole("button", { name: "선택복사" }));
  select(1);
  chooseDate();
  fireEvent.click(screen.getByRole("dialog").querySelector('button[type="button"]'));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.getByRole("checkbox", { name: "거래 1 선택" })).toBeChecked();
  expect(global.fetch).not.toHaveBeenCalled();
});


test("applies two local note edits and copies all three in order", async () => {
  global.fetch.mockResolvedValue(success());
  setup();
  fireEvent.click(screen.getByText("선택복사"));
  [3, 1, 2].forEach(select);
  for (const id of [1, 2]) {
    await act(async () => fireEvent.click(screen.getByLabelText(`거래 ${id} 상세`)));
    fireEvent.change(screen.getByLabelText("비고:"), { target: { value: `새 메모 ${id}` } });
    fireEvent.click(screen.getByText("복사본에 적용"));
  }
  await act(async () => fireEvent.click(screen.getByLabelText("거래 1 상세")));
  expect(screen.getByLabelText("비고:")).toHaveValue("새 메모 1");
  fireEvent.change(screen.getByLabelText("비고:"), { target: { value: "취소할 변경" } });
  fireEvent.click(screen.getByRole("dialog").querySelector("button[type=button]"));
  expect(global.fetch).not.toHaveBeenCalled();
  chooseDate();
  expect(screen.getByRole("dialog")).toHaveTextContent("2건 편집됨");
  fireEvent.click(screen.getByText("복사 실행"));
  await waitFor(() => expect(refresh).toHaveBeenCalled());
  const payloads = global.fetch.mock.calls.map(([, options]) => {
    const params = new URLSearchParams(options.body);
    expect(params.has("action")).toBe(false);
    return JSON.parse(params.get("data"));
  });
  expect(payloads.map(item => item.note)).toEqual(["메모 3", "새 메모 1", "새 메모 2"]);
  expect(transactions.map(item => item.note)).toEqual(["메모 1", "메모 2", "메모 3"]);
  expect(payloads.every(item => !("id" in item) && item.date === "2026-10-02")).toBe(true);
});
