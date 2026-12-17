import { useNotify } from "./Notices";
import { Analyzer, type Selection } from "./Analyzer";
import { ChartNoAxesCombined } from "lucide-react";
import { useGateName } from "./settings";
import { ResultsTable, pageSize } from "./ResultsTable";
import { FilterBar, SearchField } from "./FilterBar";
import { useState } from "react";
import {
  ActionIcon,
  Button,
  Checkbox,
  Drawer,
  Group,
  Table,
  Tooltip,
  Highlight,
  Select,
} from "@mantine/core";
import { ArrowDown, ArrowUp, Download, FileText, Files, X } from "lucide-react";
import { logs, bytes, levels, formatDate, saveLogs, type Log } from "./logData";

const total = (rows: Log[]) => rows.reduce((n, f) => n + f.size, 0);
const options = ["Все события", "Ошибки", "Предупреждения", "Без ошибок"];
const includes = (line: string, q: string) =>
  line.toLowerCase().includes(q.trim().toLowerCase());
function FileView({
  file,
  query,
  download,
}: {
  file: Log;
  query: string;
  download: () => void;
}) {
  const gateName = useGateName();
  const [term, set] = useState(includes(file.content, query) ? query : "");
  const [level, pick] = useState("");
  const result = file.lines.filter(
    (l) => includes(l, term) && (!level || l.split(" ")[2] === level),
  );
  return (
    <div className="viewer">
      <Group justify="space-between">
        <span>
          {gateName(file.gate)} · {bytes(file.size)}
        </span>
        <Button onClick={download} leftSection={<Download size={16} />}>
          Скачать файл
        </Button>
      </Group>
      <SearchField placeholder="Найти в файле" query={term} onQuery={set} />
      <Group gap={6}>
        {["", ...levels].map((l, i) => (
          <button
            key={l}
            className={l === level ? "pill active" : "pill"}
            onClick={() => pick(l)}
          >
            {l || "Все"} · {i ? file.counts[i - 1] : file.lines.length}
          </button>
        ))}
      </Group>
      <div>Найдено строк · {result.length}</div>
      <div className="raw">
        {result.map((line) => (
          <div className={line.split(" ")[2]} key={line}>
            <Highlight highlight={term.trim()}>{line}</Highlight>
          </div>
        ))}
        {!result.length && "Совпадений нет"}
      </div>
    </div>
  );
}
export function Logs({ analysis }: { analysis: boolean }) {
  const [selection, selectSource] = useState<Selection>({
    type: "all",
    files: logs,
  });
  const [version, restart] = useState(0);
  function analyze(type: Selection["type"], files: Log[]) {
    if (
      selection.type === type &&
      selection.files.length === files.length &&
      files.every((file, i) => file === selection.files[i])
    ) {
      location.hash = "analysis";
      return;
    }
    selectSource({ type, files });
    restart((n) => n + 1);
    location.hash = "analysis";
  }
  const gateName = useGateName();
  const [query, search] = useState("");
  const [ids, choose] = useState<string[]>([]);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [kind, filter] = useState(options[0]);
  const [selected, select] = useState<Log[]>([]);
  const [only, show] = useState(false);
  const [file, open] = useState<Log | null>(null);
  const [page, go] = useState(1);
  const [sort, order] = useState("date");
  const [asc, flip] = useState(false);
  const notify = useNotify();
  function download(rows: Log[]) {
    try {
      saveLogs(rows);
      notify(
        "Скачивание началось",
        rows.length === 1
          ? gateName(rows[0].gate) + " - " + rows[0].name
          : "Архив ZIP · Файлов " + rows.length,
      );
    } catch {
      notify("Не удалось подготовить файлы", "Повторите скачивание", true);
    }
  }
  const rows = (only ? selected : logs)
    .filter(
      (f) =>
        only ||
        ((!ids.length || ids.includes(String(f.gate))) &&
          (!from || f.date >= from) &&
          (!to || f.date <= to) &&
          [true, f.counts[2] > 0, f.counts[1] > 0, !f.counts[2]][
            options.indexOf(kind)
          ] &&
          (!query.trim() ||
            includes(f.path, query) ||
            includes(f.content, query))),
    )
    .sort((a, b) => {
      const v = (f: Log) =>
        sort === "size"
          ? f.size
          : sort === "gate"
            ? f.gate
            : sort === "errors"
              ? f.counts[2]
              : sort === "name"
                ? f.name
                : f.date + f.time;
      return (
        (asc ? 1 : -1) *
        String(v(a)).localeCompare(String(v(b)), "ru", { numeric: true })
      );
    });
  const visible = rows.slice((page - 1) * pageSize, page * pageSize);
  const checked = rows.filter((f) => selected.includes(f)).length;
  const selectedGates = new Set(selected.map((f) => f.gate));
  const records = rows.reduce((sum, file) => sum + file.lines.length, 0);
  const errors = rows.reduce((n, f) => n + f.counts[2], 0);
  const warnings = rows.reduce((sum, f) => sum + f.counts[1], 0);
  function reset() {
    choose([]);
    search("");
    setFrom("");
    setTo("");
    filter(options[0]);
    go(1);
    show(false);
  }
  function update(next: Log[]) {
    select(next);
    if (!next.length) show(false);
    if (only)
      go(Math.max(1, Math.min(page, Math.ceil(next.length / pageSize))));
  }
  const cols = [
    ["name", "Имя файла"],
    ["gate", "Гейт"],
    ["date", "Дата и время"],
    ["size", "Размер"],
    ["errors", "Ошибки"],
  ];
  return (
    <div className="desk">
      <div className="desk-title log-title">
        <h1>Логи</h1>
        <div className="tabs">
          <button
            aria-pressed={!analysis}
            onClick={() => (location.hash = "logs")}
          >
            <Files size={17} />
            Файлы
          </button>
          <button
            aria-pressed={analysis}
            onClick={() => {
              if (!analysis) {
                if (selected.length) analyze("selected", selected);
                else if (rows.length !== logs.length) analyze("results", rows);
                else analyze("all", logs);
              }
            }}
          >
            <ChartNoAxesCombined size={18} />
            Анализатор
          </button>
        </div>
      </div>
      <div hidden={!analysis}>
        {(analysis || version > 0) && (
          <Analyzer
            key={version}
            selection={selection}
            exit={() => (location.hash = "logs")}
          />
        )}
      </div>
      <div hidden={analysis}>
        <div className="sheet files">
          {!only ? (
            <div className="log-filters">
              <FilterBar
                multiple
                from={from}
                to={to}
                onFrom={(v) => {
                  setFrom(v);
                  go(1);
                }}
                onTo={(v) => {
                  setTo(v);
                  go(1);
                }}
                ids={ids}
                onIds={(v) => {
                  choose(v);
                  go(1);
                }}
                category="События"
                options={options}
                value={kind}
                onCategory={(v) => {
                  filter(v);
                  go(1);
                }}
                query={query}
                placeholder="Поиск по имени или содержимому"
                onQuery={(v) => {
                  search(v);
                  go(1);
                }}
                reset={reset}
              />
            </div>
          ) : (
            <Button
              variant="subtle"
              m={12}
              onClick={() => {
                show(false);
                go(1);
              }}
            >
              ← Вернуться к результатам
            </Button>
          )}
          <div className="file-meta">
            <strong>
              {only ? "Выбрано файлов" : "Файлов"} · {rows.length}
            </strong>
            <span>Записей · {records.toLocaleString("ru-RU")}</span>
            <div className="meta-events">
              <span>
                Предупреждения <b>{warnings}</b>
              </span>
              <span>
                Ошибки <b>{errors}</b>
              </span>
            </div>
          </div>
          <ResultsTable
            kind="logs"
            count={rows.length}
            page={page}
            onChange={go}
            empty={
              <div className="empty">
                Файлов не найдено{" "}
                <Button variant="subtle" onClick={reset}>
                  Сбросить фильтры
                </Button>
              </div>
            }
          >
            <Table.Thead>
              <Table.Tr>
                <Table.Th>
                  <Tooltip label={"Все результаты · " + rows.length}>
                    <Checkbox
                      size="sm"
                      aria-label={
                        "Выбрать все результаты (" + rows.length + ")"
                      }
                      disabled={!rows.length}
                      checked={!!rows.length && checked === rows.length}
                      indeterminate={!!checked && checked < rows.length}
                      onChange={() =>
                        update(
                          checked === rows.length
                            ? selected.filter((f) => !rows.includes(f))
                            : Array.from(new Set([...selected, ...rows])),
                        )
                      }
                    />
                  </Tooltip>
                </Table.Th>
                {cols.map(([key, label]) => (
                  <Table.Th key={key}>
                    <button
                      onClick={() => {
                        flip(key === sort ? !asc : true);
                        order(key);
                        go(1);
                      }}
                    >
                      {label}
                      {sort === key ? (
                        asc ? (
                          <ArrowUp size={14} />
                        ) : (
                          <ArrowDown size={14} />
                        )
                      ) : null}
                    </button>
                  </Table.Th>
                ))}
                <Table.Th>
                  <div className="compact-sort">
                    <Select
                      aria-label="Сортировать по"
                      size="xs"
                      value={sort}
                      allowDeselect={false}
                      data={cols.map(([value, label]) => ({ value, label }))}
                      onChange={(key) => {
                        if (key) {
                          order(key);
                          go(1);
                        }
                      }}
                    />
                    <ActionIcon
                      variant="subtle"
                      aria-label={asc ? "По убыванию" : "По возрастанию"}
                      onClick={() => {
                        flip(!asc);
                        go(1);
                      }}
                    >
                      {asc ? <ArrowUp size={16} /> : <ArrowDown size={16} />}
                    </ActionIcon>
                  </div>
                </Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {visible.map((f) => (
                <Table.Tr
                  key={f.path}
                  className={selected.includes(f) ? "selected" : ""}
                >
                  <Table.Td>
                    <Checkbox
                      size="sm"
                      aria-label={f.path}
                      checked={selected.includes(f)}
                      onChange={() =>
                        update(
                          selected.includes(f)
                            ? selected.filter((x) => x !== f)
                            : [...selected, f],
                        )
                      }
                    />
                  </Table.Td>
                  <Table.Td>
                    <button className="filename" onClick={() => open(f)}>
                      <FileText size={19} />
                      {f.name}
                    </button>
                    {!only && query.trim() && !includes(f.path, query) && (
                      <Highlight className="excerpt" highlight={query.trim()}>
                        {f.lines.find((l) => includes(l, query))?.slice(11) ||
                          ""}
                      </Highlight>
                    )}
                  </Table.Td>
                  <Table.Td>{gateName(f.gate)}</Table.Td>
                  <Table.Td>
                    {formatDate(f.date)} <span className="muted">{f.time}</span>
                  </Table.Td>
                  <Table.Td>{bytes(f.size)}</Table.Td>
                  <Table.Td>
                    {f.counts[2] ? (
                      <span className="bad">{f.counts[2]}</span>
                    ) : (
                      <span className="muted">0</span>
                    )}
                  </Table.Td>
                  <Table.Td>
                    <Tooltip label="Скачать файл">
                      <ActionIcon
                        variant="subtle"
                        color="gray"
                        aria-label={"Скачать " + f.path}
                        onClick={() => download([f])}
                      >
                        <Download size={17} />
                      </ActionIcon>
                    </Tooltip>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </ResultsTable>
        </div>
        {!!selected.length && (
          <div className="bulk">
            <Checkbox
              color="blue"
              checked
              aria-label="Снять выбор"
              onChange={() => update([])}
            />
            <b>
              Выбрано {selected.length} · {bytes(total(selected))}
            </b>
            <span>Гейтов {selectedGates.size}</span>
            <button
              onClick={() => {
                show(!only);
                go(1);
              }}
            >
              {only ? "К результатам" : "Показать выбранные"}
            </button>
            <Button
              leftSection={<Download size={17} />}
              onClick={() => download(selected)}
            >
              {selected.length > 1 ? "Скачать ZIP" : "Скачать"}
            </Button>
            <ActionIcon
              variant="transparent"
              c="white"
              aria-label="Очистить выбор"
              onClick={() => update([])}
            >
              <X size={17} />
            </ActionIcon>
          </div>
        )}
      </div>
      <Drawer
        opened={!!file}
        onClose={() => open(null)}
        title={file?.name}
        position="right"
        size="xl"
      >
        {file && (
          <FileView
            file={file}
            query={query}
            download={() => download([file])}
          />
        )}
      </Drawer>
    </div>
  );
}
