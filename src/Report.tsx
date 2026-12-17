import { useNotify } from "./Notices";
import { ResultsTable, pageSize } from "./ResultsTable";
import { FilterBar } from "./FilterBar";
import { Download } from "lucide-react";
import { useState } from "react";
import { Button, Table } from "@mantine/core";

const rows = Array.from({ length: 150 }, (_, i) => {
  const failed = i % 20 === 5;
  return {
    date: "2026-12-12",
    time: "12:24",
    gate: String((i % 9) + 1),
    status: failed ? "Не работает" : "Работает",
    message: failed ? "Проблемы: сервис Беркут" : "Ок",
  };
});
const defaults = { from: "", to: "", gate: "", status: "Все", search: "" };
export function Report() {
  const notify = useNotify();
  const [filters, set] = useState(defaults);
  const [page, go] = useState(1);
  function change(patch: Partial<typeof defaults>) {
    set({ ...filters, ...patch });
    go(1);
  }
  const { from, to, gate, status, search } = filters;
  const results = rows.filter(
    (r) =>
      (!from || r.date >= from) &&
      (!to || r.date <= to) &&
      (!gate || gate === r.gate) &&
      (status === "Все" || status === r.status) &&
      [r.message, r.status]
        .join(" ")
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  const visible = results.slice((page - 1) * pageSize, page * pageSize);
  function download() {
    const csv = [
      "Дата;Гейт;Статус;Сообщения",
      ...results.map((r) =>
        [r.date + " " + r.time, r.gate, r.status, r.message].join(";"),
      ),
    ].join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }),
    );
    a.download = "q-gate.csv";
    a.click();
    notify("Отчёт подготовлен", a.download);
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  return (
    <>
      <FilterBar
        from={from}
        to={to}
        onFrom={(from) => change({ from })}
        onTo={(to) => change({ to })}
        ids={gate ? [gate] : []}
        onIds={(ids) => change({ gate: ids[0] || "" })}
        category="Статус"
        options={["Все", "Работает", "Не работает"]}
        value={status}
        onCategory={(status) => change({ status })}
        query={search}
        placeholder="Сообщение, статус и прочее"
        onQuery={(search) => change({ search })}
        reset={() => change(defaults)}
      >
        <Button
          h={44}
          leftSection={<Download size={16} />}
          onClick={download}
          disabled={!results.length}
        >
          Экспорт
        </Button>
      </FilterBar>
      <ResultsTable
        kind="report"
        count={results.length}
        page={page}
        onChange={go}
        empty={<p>Записей нет</p>}
      >
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Дата</Table.Th>
            <Table.Th>Статус</Table.Th>
            <Table.Th>Сообщения</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {visible.map((r, i) => (
            <Table.Tr key={i}>
              <Table.Td>
                {r.date.split("-").reverse().join(".")} {r.time}
              </Table.Td>
              <Table.Td>{r.status}</Table.Td>
              <Table.Td>{r.message}</Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </ResultsTable>
    </>
  );
}
