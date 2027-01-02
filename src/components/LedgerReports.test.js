import { fireEvent, render, screen } from "@testing-library/react";
import { ExpenseView } from "./LedgerReports";

jest.mock("../ledgerApi", () => ({ getLedger: jest.fn() }));

test("changes the report year independently while retaining the selected quarter", () => {
  const transactions = [
    ["2025-01-15", 300],
    ["2025-05-15", 100],
    ["2026-05-15", 200],
  ].map(([date, amount]) => ({ date, amount, type: "경비", debitAccount: "01.식비" }));

  render(<ExpenseView transactions={transactions} initialMonth="2026-05" />);
  fireEvent.change(screen.getByLabelText("조회 기간"), { target: { value: "quarter" } });
  fireEvent.change(screen.getByLabelText("연도"), { target: { value: "2025" } });
  expect(screen.getByLabelText("분기")).toHaveValue("2");
  expect(screen.getAllByText("100원")).not.toHaveLength(0);

  fireEvent.change(screen.getByLabelText("조회 기간"), { target: { value: "year" } });
  expect(screen.getByLabelText("연도")).toHaveValue("2025");
  expect(screen.getAllByText("400원")).not.toHaveLength(0);
  fireEvent.change(screen.getByLabelText("연도"), { target: { value: "2026" } });
  expect(screen.getAllByText("200원")).not.toHaveLength(0);
});
