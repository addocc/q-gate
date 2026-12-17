import { DetailFilters, emptyDetails, fits } from "./DetailFilters";
import { useMemo, useState } from "react";
import {
  ActionIcon,
  Button,
  Checkbox,
  Drawer,
  Group,
  MultiSelect,
  Popover,
  Select,
  Table,
  TextInput,
  Tooltip,
} from "@mantine/core";
import {
  ArrowRight,
  CalendarRange,
  Eraser,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { SearchField } from "./FilterBar";
import { ResultsTable, pageSize } from "./ResultsTable";
import { logs, formatDate } from "./logData";
import { dateRange } from "./analysisDates";
import { useGateName } from "./settings";
import {
  parseFiles,
  type Entry,
  type Source,
  reason,
  reasons,
  isError,
  direction,
  verdict,
  anomaly,
  first,
  successful,
  timing,
  pct,
  num,
} from "./analysisData";
import {
  Diagnostics,
  PassageStats,
  inPoint,
  message,
  type Point,
} from "./Diagnostics";
import "./analysis.css";

const sections = {
  visits: "Проходы",
  errors: "Ошибки",
  warnings: "Предупреждения",
  anomalies: "Аномалии",
  comparison: "Сравнение гейтов",
} as const;
type Section = keyof typeof sections;
const order = Object.keys(sections) as Section[];
function firstSection(entries: Entry[]): Section {
  if (entries.some((r) => r.pass)) return "visits";
  if (entries.some(isError)) return "errors";
  if (entries.some((r) => r.level === "WARN")) return "warnings";
  return "errors";
}
const emptyPeriod = { from: "", to: "" };
const emptyFilters = {
  ...emptyPeriod,
  ids: [] as string[],
  dir: "Все",
  include: [...reasons],
};
export type Selection = {
  type: "all" | "selected" | "results";
  files: Source[];
};
export function Analyzer({
  selection,
  exit,
}: {
  selection: Selection;
  exit: () => void;
}) {
  const gateName = useGateName();
  const [source, choose] = useState<string>(selection.type);
  const files = source === "all" ? logs : selection.files;
  const [f, set] = useState(emptyFilters);
  const all = useMemo(() => parseFiles(files), [files]);
  const [active, view] = useState<Section | null>(null);
  const section = active ?? firstSection(all);
  const [point, focus] = useState<Point | null>(null);
  const [topic, pick] = useState("");
  function clearPoint() {
    focus(null);
    pick("");
  }
  const technical = section === "errors" || section === "warnings";

  const [details, setDetails] = useState(emptyDetails);
  const [anomalyFilters, setAnomalyFilters] = useState(emptyDetails);
  const hasPassFilters = section === "visits" || section === "anomalies";
  const currentFilters = section === "anomalies" ? anomalyFilters : details;
  const setCurrentFilters =
    section === "anomalies" ? setAnomalyFilters : setDetails;
  const [query, search] = useState("");
  const [page, go] = useState(1);
  const [slice, narrow] = useState<{
    title: string;
    test: (r: Entry) => boolean;
  } | null>(null);
  const [detail, inspect] = useState<Entry | null>(null);
  const [calendar, showCalendar] = useState(false);
  const [temp, dates] = useState(emptyPeriod);

  const devices = useMemo(
    () => Array.from(new Set(all.map((r) => r.gate))).sort((a, b) => a - b),
    [all],
  );
  const last = all[0]?.date;
  const name = (g: number) => (g ? gateName(g) || "Гейт " + g : "Без гейта");
  const scoped = useMemo(
    () =>
      all.filter(
        (r) =>
          (!f.ids.length || f.ids.includes(String(r.gate))) &&
          (!f.from || r.date >= f.from) &&
          (!f.to || (!!r.date && r.date <= f.to)),
      ),
    [all, f],
  );
  const base = useMemo(
    () =>
      scoped.filter(
        (r) =>
          (f.dir === "Все" || direction(r.pass) === f.dir) &&
          (!r.pass ||
            reason(r.pass) < 0 ||
            f.include.includes(reasons[reason(r.pass)])),
      ),
    [scoped, f],
  );
  const warnings = useMemo(
    () => scoped.filter((r) => r.level === "WARN"),
    [scoped],
  );
  const visits = useMemo(() => base.filter((r) => r.pass), [base]);
  const problems = useMemo(() => scoped.filter(isError), [scoped]);
  const unusual = useMemo(() => visits.filter(anomaly), [visits]);

  const group = section === "comparison";

  const list =
    section === "warnings"
      ? warnings
      : section === "errors"
        ? problems
        : section === "anomalies"
          ? unusual
          : visits;
  const mapDomain = technical ? scoped : visits;
  const pointRows = useMemo(
    () => (point ? list.filter((r) => inPoint(r, point)) : list),
    [list, point],
  );
  const chosenRows = useMemo(
    () => (topic ? pointRows.filter((r) => message(r) === topic) : pointRows),
    [pointRows, topic],
  );
  function selectPoint(next: Point | null) {
    focus(next);
    if (next) {
      pick("");
      if (section === "anomalies")
        setAnomalyFilters({ ...anomalyFilters, anomaly: "" });
    }
    go(1);
  }
  const searched = useMemo(
    () =>
      chosenRows.filter(
        (r) =>
          (!slice || slice.test(r)) &&
          (!query.trim() ||
            [
              r.raw,
              r.file,
              name(r.gate),
              r.pass ? verdict(r.pass.result) : "",
              direction(r.pass),
              section === "anomalies" ? anomaly(r) : "",
            ]
              .join(" ")
              .toLowerCase()
              .includes(query.trim().toLowerCase())),
      ),
    [slice, chosenRows, query, section, gateName],
  );
  const matched = useMemo(
    () =>
      hasPassFilters
        ? searched.filter((r) => fits(r.pass!, currentFilters))
        : searched,
    [hasPassFilters, searched, currentFilters],
  );
  function move(tab: Section) {
    clearPoint();
    view(tab);
    go(1);
    search("");
    narrow(null);
    inspect(null);
  }
  function drill(title: string, test: (r: Entry) => boolean) {
    setDetails(emptyDetails);
    move("visits");
    requestAnimationFrame(() =>
      document
        .querySelector(".an-table")
        ?.scrollIntoView({ block: "start", behavior: "smooth" }),
    );
    narrow({ title, test });
  }
  function update(patch: Partial<typeof f>) {
    clearPoint();
    set({ ...f, ...patch });
    go(1);
  }
  function reset() {
    setDetails(emptyDetails);
    clearPoint();
    setAnomalyFilters(emptyDetails);
    set(emptyFilters);
    narrow(null);
    search("");
    go(1);
  }
  function changeSource(v: string) {
    choose(v);
    reset();
    view(null);
  }
  const grouped = useMemo(() => {
    const buckets = new Map<number, Entry[]>();
    if (!group) return [];
    for (const r of scoped) {
      if (!buckets.has(r.gate)) buckets.set(r.gate, []);
      buckets.get(r.gate)!.push(r);
    }
    return Array.from(buckets, ([g, rows]) => ({
      g,
      rows,
      rate: (rows.filter(isError).length * 1000) / rows.length,
    })).sort((a, b) => b.rate - a.rate || a.g - b.g);
  }, [scoped, group]);
  const headings = group
    ? [
        "Гейт",
        "Проходы",
        "С первой попытки",
        "Успех",
        "Отказы",
        "Без итога",
        "Среднее, с",
        "P95, с",
        "Ошибки на 1 000 строк",
      ]
    : technical
      ? ["Дата и время", "Гейт", "Сервис", "Сообщение", "HTTP"]
      : [
          "Дата и время",
          "Гейт",
          "Направление",
          "Документ",
          "Посадочный",
          "Лицо",
          "Итог",
          "Время, с",
          ...(section === "anomalies" ? ["Аномалия"] : []),
        ];
  function cells(r: Entry) {
    const p = r.pass!;
    const initial = [
      r.date ? formatDate(r.date) + " " + r.time : "—",
      name(r.gate),
    ];
    return technical
      ? [
          ...initial,
          r.file.split("/").pop()?.split("_")[0] || "—",
          message(r),
          r.http || "—",
        ]
      : [
          ...initial,
          direction(p),
          p.attempts ? "Попытка " + p.attempts : "Не прочитан",
          p.boarding ? "Есть" : "Нет",
          verdict(p.face),
          verdict(p.result),
          p.seconds,
          ...(section === "anomalies" ? [anomaly(r)] : []),
        ];
  }
  function summaryCells({ g, rows, rate }: (typeof grouped)[number]) {
    const v = rows.filter((r) => r.pass),
      t = timing(v.filter(successful));
    return [
      name(g),
      v.length,
      pct(v.filter(first).length, v.length),
      v.filter(successful).length,
      v.filter((r) => r.pass!.result === "fail").length,
      v.filter((r) => r.pass!.result === "none").length,
      t.length ? Number(t[0].toFixed(1)) : "—",
      t.length ? Number(t[3].toFixed(1)) : "—",
      Number(rate.toFixed(1)),
    ];
  }
  const count = group ? grouped.length : matched.length;
  function noResults() {
    if (!all.length) return "В выбранных файлах нет записей";
    if (!scoped.length) return "За этот период нет записей";
    if (list.length) return "Нет подходящих записей";
    if (section === "errors") return "Ошибок не обнаружено";
    if (section === "warnings") return "Предупреждений нет";
    if (!visits.length) return "В выборке нет данных о проходах";
    return "Аномалий не обнаружено";
  }
  const hasLocalFilters = Boolean(
    point ||
    topic ||
    query ||
    slice ||
    (hasPassFilters && Object.values(currentFilters).some(Boolean)),
  );
  const canReset = Boolean(
    f.from ||
    f.to ||
    f.ids.length ||
    (hasPassFilters &&
      (f.dir !== "Все" || f.include.length !== reasons.length)) ||
    hasLocalFilters,
  );
  function resetResults() {
    if (!list.length || !hasLocalFilters) {
      reset();
      return;
    }
    if (hasPassFilters) setCurrentFilters(emptyDetails);
    move(section);
  }
  const sourceItems = [
    { value: "all", label: "Все файлы · " + logs.length },
    ...(selection.type === "all"
      ? []
      : [
          {
            value: selection.type,
            label:
              (selection.type === "selected" ? "Выбранные" : "Найденные") +
              " · " +
              selection.files.length,
          },
        ]),
  ];
  const invalid = !!(temp.from && temp.to && temp.from > temp.to);
  const from = f.from || all.at(-1)?.date || "";
  const to = f.to || last || "";
  const period =
    from === to
      ? formatDate(from) || "Все даты"
      : [
          from ? formatDate(from) : "Начало",
          to ? formatDate(to) : "Конец",
        ].join(" – ");
  const counts: Partial<Record<Section, number>> = {
    errors: problems.length,
    warnings: warnings.length,
    anomalies: unusual.length,
  };
  return (
    <div className="analytics">
      <div className="sheet an-head">
        <div className="an-filters">
          {selection.type !== "all" && (
            <Select
              label="Источник"
              data={sourceItems}
              value={source}
              allowDeselect={false}
              onChange={(v) => v && changeSource(v)}
            />
          )}
          <div className="period-field">
            <span>Период</span>
            <Popover
              opened={calendar}
              onChange={showCalendar}
              position="bottom-start"
              shadow="md"
              radius={14}
              width={314}
            >
              <Popover.Target>
                <button
                  onClick={() => {
                    dates({ from, to });
                    showCalendar(!calendar);
                  }}
                >
                  <span>{period}</span>
                  <CalendarRange size={16} />
                </button>
              </Popover.Target>
              <Popover.Dropdown fw={400}>
                {last && (
                  <div className="period-anchor">
                    Последняя дата в логах — {dateRange(last)}
                  </div>
                )}
                <Group gap={4} mb={12} justify="space-between">
                  {[1, 7, 30, 0].map((days) => (
                    <Button
                      key={days}
                      px={6}
                      h={28}
                      radius={8}
                      size="compact-xs"
                      variant="light"
                      disabled={!last && days > 0}
                      onClick={() => {
                        if (!days) {
                          dates({
                            from: all.at(-1)?.date || "",
                            to: last || "",
                          });
                          return;
                        }
                        const start = new Date(last + "T00:00:00Z");
                        if (Number.isFinite(+start)) {
                          start.setUTCDate(start.getUTCDate() - days + 1);
                          dates({
                            from: start.toISOString().slice(0, 10),
                            to: last,
                          });
                        }
                      }}
                    >
                      {days === 1
                        ? "Последний день"
                        : days
                          ? days + " дней"
                          : "Всё"}
                    </Button>
                  ))}
                </Group>
                <div className="period-grid">
                  {(["from", "to"] as const).map((k, i) => (
                    <TextInput
                      key={k}
                      type="date"
                      label={i === 0 ? "С" : "По"}
                      value={temp[k]}
                      onChange={(e) => dates({ ...temp, [k]: e.target.value })}
                    />
                  ))}
                </div>
                {invalid && (
                  <p role="alert">Дата начала позже даты окончания.</p>
                )}
                <Button
                  mt={12}
                  fullWidth
                  disabled={invalid}
                  onClick={() => {
                    update(temp);
                    showCalendar(false);
                  }}
                >
                  Применить
                </Button>
              </Popover.Dropdown>
            </Popover>
          </div>
          <MultiSelect
            label="Гейты"
            value={f.ids}
            data={devices.map((g) => ({ label: name(g), value: String(g) }))}
            placeholder={f.ids.length ? "" : "Все гейты"}
            onChange={(ids) => update({ ids })}
          />
          {hasPassFilters && (
            <>
              <Select
                label="Направление"
                data={["Все", "Прилёт", "Вылет"]}
                value={f.dir}
                allowDeselect={false}
                onChange={(dir) => dir && update({ dir })}
              />
              <Popover
                shadow="md"
                radius={14}
                position="bottom-end"
                width={292}
              >
                <Popover.Target>
                  <Button
                    variant="default"
                    leftSection={<SlidersHorizontal size={16} />}
                  >
                    Состав
                    {f.include.length !== 4 ? " · " + f.include.length : ""}
                  </Button>
                </Popover.Target>
                <Popover.Dropdown>
                  <Checkbox.Group
                    label="Включить в расчёт"
                    fw={400}
                    value={f.include}
                    onChange={(include) => update({ include })}
                  >
                    {reasons.map((r) => (
                      <Checkbox my={14} key={r} value={r} label={r} />
                    ))}
                  </Checkbox.Group>
                  <Button
                    variant="light"
                    fullWidth
                    onClick={() => update({ include: [...reasons] })}
                  >
                    Учитывать все
                  </Button>
                </Popover.Dropdown>
              </Popover>
            </>
          )}
          <Tooltip label="Сбросить фильтры">
            <ActionIcon
              aria-label="Сбросить фильтры анализатора"
              variant="default"
              radius={12}
              size={44}
              onClick={reset}
            >
              <Eraser size={17} />
            </ActionIcon>
          </Tooltip>
        </div>
        <div className="investigation-heading">
          <div className="an-nav">
            {order.map((i) => (
              <button
                key={i}
                aria-pressed={section === i}
                onClick={() => {
                  if (section !== i) move(i);
                }}
              >
                {sections[i]}
                {counts[i] !== undefined && <span>{num(counts[i]!)}</span>}
              </button>
            ))}
          </div>
        </div>
      </div>
      {(section === "errors" ||
        section === "warnings" ||
        section === "anomalies") &&
        list.length > 0 && (
          <Diagnostics
            rows={list}
            subset={pointRows}
            domain={mapDomain}
            from={from}
            to={to}
            section={section}
            point={point}
            topic={section === "anomalies" ? anomalyFilters.anomaly : topic}
            focus={selectPoint}
            pick={(v) => {
              if (section === "anomalies")
                setAnomalyFilters({ ...anomalyFilters, anomaly: v });
              else pick(v);
              go(1);
            }}
          />
        )}
      {section === "visits" && !!visits.length && (
        <PassageStats visits={visits} drill={drill} />
      )}
      <div className="sheet an-table">
        <Group mb={16} gap={10} className="case-heading">
          <h2>
            {technical
              ? "Случаи"
              : section === "visits"
                ? "Детали проходов"
                : sections[section]}{" "}
            · {num(count)}
          </h2>
          {point && (
            <Button
              size="compact-sm"
              variant="light"
              rightSection={<X size={14} />}
              onClick={() => selectPoint(null)}
            >
              {[
                point.g ? name(point.g) : "",
                point.day ? formatDate(point.day) : "",
              ]
                .filter(Boolean)
                .join(" · ")}
            </Button>
          )}
          {topic && (
            <Button
              size="compact-sm"
              variant="light"
              rightSection={<X size={14} />}
              onClick={() => {
                pick("");
                go(1);
              }}
            >
              {topic}
            </Button>
          )}
          {!group && !hasPassFilters && (
            <SearchField
              query={query}
              onQuery={(q) => {
                search(q);
                go(1);
              }}
              placeholder="Сообщение, гейт или код HTTP"
            />
          )}
        </Group>
        {hasPassFilters && (
          <DetailFilters
            key={section}
            anomalies={section === "anomalies"}
            value={currentFilters}
            apply={(v) => {
              setCurrentFilters(v);
              go(1);
            }}
            rows={searched}
            query={query}
            search={(q) => {
              search(q);
              go(1);
            }}
            slice={slice?.title}
            clearSlice={() => {
              narrow(null);
              go(1);
            }}
          />
        )}
        {group && (
          <p>
            По убыванию частоты ошибок. Для каждого гейта учитываются все строки
            за период.
          </p>
        )}
        {section === "anomalies" && (
          <p>
            Проходы дольше 30 секунд, четыре и более попытки, отсутствие итога
            или расхождение вердиктов.
          </p>
        )}
        <ResultsTable
          kind="analysis"
          count={count}
          page={page}
          onChange={go}
          empty={
            <div className="empty">
              {noResults()}{" "}
              <Button variant="subtle" onClick={canReset ? resetResults : exit}>
                {canReset ? "Сбросить" : "К файлам"}
              </Button>
            </div>
          }
        >
          <Table.Thead>
            <Table.Tr>
              {headings.map((h) => (
                <Table.Th key={h}>{h}</Table.Th>
              ))}
              <Table.Th />
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {group
              ? grouped
                  .slice((page - 1) * pageSize, page * pageSize)
                  .map((item) => (
                    <Table.Tr key={item.g}>
                      {summaryCells(item).map((v, i) => (
                        <Table.Td key={i}>{v}</Table.Td>
                      ))}
                      <Table.Td>
                        <Button
                          variant="subtle"
                          size="compact-xs"
                          onClick={() => {
                            setDetails(emptyDetails);
                            update({
                              ids: [String(item.g)],
                              dir: "Все",
                              include: [...reasons],
                            });
                            setAnomalyFilters(emptyDetails);
                            move(firstSection(item.rows));
                            window.scrollTo({ top: 0 });
                          }}
                        >
                          Открыть
                        </Button>
                      </Table.Td>
                    </Table.Tr>
                  ))
              : matched
                  .slice((page - 1) * pageSize, page * pageSize)
                  .map((r, i) => (
                    <Table.Tr key={i} onClick={() => inspect(r)}>
                      {cells(r).map((c, j) => (
                        <Table.Td key={j}>
                          <span
                            className={
                              c === "Успех" || c === "INFO"
                                ? "good"
                                : c === "Отказ" || c === "ERROR"
                                  ? "problem"
                                  : ""
                            }
                          >
                            {c}
                          </span>
                        </Table.Td>
                      ))}
                      <Table.Td>
                        <ActionIcon
                          aria-label="Открыть запись"
                          variant="subtle"
                          onClick={() => inspect(r)}
                        >
                          <ArrowRight size={16} />
                        </ActionIcon>
                      </Table.Td>
                    </Table.Tr>
                  ))}
          </Table.Tbody>
        </ResultsTable>
      </div>
      <Drawer
        opened={!!detail}
        onClose={() => inspect(null)}
        title={detail?.pass ? "Проход · " + detail.pass.id : "Исходная запись"}
        position="right"
        size="lg"
      >
        {detail && (
          <div className="inspect-record">
            <b>
              {detail.file} · строка {detail.line}
            </b>
            {headings.map((h, j) =>
              h === "Запись" || h === "Файл" ? null : (
                <div key={h}>
                  <span>{h}</span>
                  <span>{cells(detail)[j]}</span>
                </div>
              ),
            )}
            <pre>{detail.raw}</pre>
          </div>
        )}
      </Drawer>
    </div>
  );
}
