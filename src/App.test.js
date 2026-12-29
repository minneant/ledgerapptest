import { fireEvent, render, screen } from "@testing-library/react";
import axios from "axios";
import App from "./App";

jest.mock("axios", () => ({ get: jest.fn() }));
jest.mock("./components/ChartView", () => () => null);
jest.mock("@fullcalendar/daygrid", () => ({}));
jest.mock("@fullcalendar/interaction", () => ({}));
jest.mock("@fullcalendar/react", () => {
  const React = require("react");
  return React.forwardRef(({ dateClick }, ref) => {
    React.useImperativeHandle(ref, () => ({ getApi: () => ({ refetchEvents() {} }) }));
    return <>
      <button onClick={() => dateClick({ dateStr: "2026-09-01" })}>첫 날짜</button>
      <button onClick={() => dateClick({ dateStr: "2026-09-02" })}>다른 날짜</button>
    </>;
  });
});

test("changing the selected calendar date clears the copy selection", async () => {
  axios.get.mockResolvedValue({ data: [1, 2].map((id) => ({
    id, date: `2026-09-0${id}`, type: "경비", amount: 1000,
    debitAccount: "비용.식비", creditAccount: "자산.은행", note: `거래 메모 ${id}`,
  })) });
  render(<App />);
  fireEvent.click(screen.getByText("첫 날짜"));
  await screen.findByText("거래 메모 1");
  fireEvent.click(screen.getByRole("button", { name: "선택복사" }));
  fireEvent.click(screen.getByRole("checkbox"));
  expect(screen.getByLabelText("복사 순서 1")).toBeInTheDocument();
  fireEvent.click(screen.getByText("다른 날짜"));
  await screen.findByText("거래 메모 2");
  expect(axios.get).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "선택복사" })).toBeInTheDocument();
});
