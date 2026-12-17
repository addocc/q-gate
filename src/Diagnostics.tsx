import { useState, type ComponentPropsWithoutRef } from "react";
import { ArrowDown, CalendarRange, X } from "lucide-react";
import {
  type Entry,
  anomalyRules,
  num,
  pct,
  reason,
  reasons,
  first,
  successful,
  timing,
  face,
  doc,
} from "./analysisData";
import { useGateName } from "./settings";
import { formatDate } from "./logData";
import { SegmentedControl, Tooltip } from "@mantine/core";
import { dateRange, dayHeader } from "./analysisDates";

export const message = (r: Entry) =>
  r.raw
    .split(" passage=")[0]
    .replace(/^\S+ \S+ \S+ \S+ \S+ /, "")
    .replace(/ HTTP \d+$/, "");
export type Point = { g: number; day: string };
export function inPoint(r: Entry, p: Point | null) {
  return !p || ((!p.g || r.gate === p.g) && (!p.day || r.date === p.day));
}
function matchesTopic(r: Entry, topic: string, isAnomaly: boolean) {
  if (!topic) return true;
  if (!isAnomaly) return message(r) === topic;
  return (
    !!r.pass &&
    anomalyRules.some((rule) => rule.label === topic && rule.test(r.pass!))
  );
}
const plural = new Intl.PluralRules("ru");
function counted(total: number, forms: [string, string, string]) {
  const form = plural.select(total);
  return num(total) + " " + forms[form === "one" ? 0 : form === "few" ? 1 : 2];
}
function MapButton({
  hint,
  ...props
}: ComponentPropsWithoutRef<"button"> & { hint: string }) {
  return (
    <Tooltip
      label={props["aria-pressed"] ? "Снять выбор на карте" : hint}
      events={{ hover: true, focus: true, touch: false }}
      multiline
      maw="min(310px, 90vw)"
      openDelay={200}
      withArrow
      fw={400}
      fz={12}
    >
      <button type="button" {...props} />
    </Tooltip>
  );
}

type Props = {
  rows: Entry[];
  subset: Entry[];
  domain: Entry[];
  from: string;
  to: string;
  point: Point | null;
  topic: string;
  section: "errors" | "warnings" | "anomalies";
  focus: (p: Point | null) => void;
  pick: (topic: string) => void;
};
export function Diagnostics({
  rows,
  subset,
  domain,
  from,
  to,
  point,
  topic,
  section,
  focus,
  pick,
}: Props) {
  const gate = useGateName();
  const anomalies = section === "anomalies";
  const what = anomalies
    ? "аномалий"
    : section === "errors"
      ? "ошибок"
      : "предупреждений";
  const times = Array.from(new Set(domain.map((r) => r.date))).sort();
  const gates = Array.from(new Set(domain.map((r) => r.gate))).sort(
    (a, b) => a - b,
  );
  const oneDay = times.length === 1;
  const single = gates.length === 1 && oneDay;
  const perGate = gates
    .map((g) => {
      const gateRows = rows.filter((r) => r.gate === g);
      const source = domain.filter((r) => r.gate === g);
      return {
        g,
        n: gateRows.length,
        cells: times.map((d) =>
          source.some((r) => r.date === d)
            ? gateRows.filter((r) => r.date === d).length
            : null,
        ),
      };
    })
    .sort((a, b) => b.n - a.n);
  const peak = Math.max(
    1,
    ...perGate.flatMap((r) => r.cells.map((v) => v || 0)),
  );
  const dailyTotals = times.map((_, i) =>
    perGate.reduce((sum, row) => sum + (row.cells[i] ?? 0), 0),
  );
  const topics = anomalies
    ? anomalyRules.map((rule) => rule.label)
    : Array.from(new Set(subset.map(message)));
  const groups = topics
    .map((title) => ({
      title,
      items: subset.filter((r) => matchesTopic(r, title, anomalies)),
    }))
    .filter((t) => t.items.length > 0)
    .sort((a, b) => b.items.length - a.items.length);
  const gateScope = point?.g
    ? gate(point.g)
    : gates.length === 1
      ? gate(gates[0])
      : counted(gates.length, ["гейт", "гейта", "гейтов"]);
  const period = oneDay ? dateRange(times[0]) : dateRange(from, to);
  const periodDays = 1 + (Date.parse(to) - Date.parse(from)) / 86400000;
  const coverage =
    times.length < periodDays
      ? "Дней с данными — " + times.length + " из " + num(periodDays)
      : "";
  const scope =
    gateScope + " · " + (point?.day ? dateRange(point.day) : period);
  const heading = anomalies
    ? "Проходы с аномалиями"
    : section === "errors"
      ? "Ошибки"
      : "Предупреждения";
  const countLabel = (n: number) =>
    counted(
      n,
      anomalies
        ? ["проход", "прохода", "проходов"]
        : section === "errors"
          ? ["ошибка", "ошибки", "ошибок"]
          : ["предупреждение", "предупреждения", "предупреждений"],
    );
  function description(items: Entry[]) {
    const services = new Set(
      items.map((r) => r.file.split("/").pop()?.split("_")[0]),
    );
    const codes = new Set(items.map((r) => r.http));
    const devices = new Set(items.map((r) => r.gate));
    return [
      !anomalies && services.size === 1 && [...services][0],
      !anomalies &&
        codes.size === 1 &&
        items[0].http >= 400 &&
        "HTTP " + items[0].http,
      !point?.g &&
        gates.length > 1 &&
        counted(devices.size, ["гейт", "гейта", "гейтов"]),
    ]
      .filter(Boolean)
      .join(" · ");
  }
  const hue = [
    "#f0f4fa",
    "#dbeaff",
    "#b9d8ff",
    "#82b6fb",
    "#438dea",
    "#1368ce",
  ];
  function press(g: number, day: string) {
    focus(point?.g === g && point.day === day ? null : { g, day });
  }
  return (
    <div
      className={
        gates.length <= 3 ? "diagnostic-grid compact-map" : "diagnostic-grid"
      }
    >
      {!single && (
        <div className="matrix-box">
          <div className="map-title">
            <h2>
              {heading}{" "}
              {oneDay
                ? "по гейтам"
                : gates.length === 1
                  ? "по дням"
                  : "по гейтам и дням"}
            </h2>
            {!oneDay && (
              <div className="legend">
                <span>0</span>
                {hue.map((c) => (
                  <i key={c} style={{ background: c }} />
                ))}
                <span>{peak}</span>
              </div>
            )}
          </div>
          <div className="map-period">
            <CalendarRange size={15} />
            <span>{period}</span>
            {coverage && <span className="map-coverage">{coverage}</span>}
          </div>
          {oneDay ? (
            <div className="daily-gates">
              {perGate.map(({ g, n }) => (
                <button
                  key={g}
                  aria-label={gate(g) + " · " + period + " · " + countLabel(n)}
                  aria-pressed={point?.g === g}
                  onClick={() => press(g, "")}
                >
                  <span>{gate(g)}</span>
                  <span className="topic-track">
                    <i style={{ width: (100 * n) / peak + "%" }} />
                  </span>
                  <span>{num(n)}</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="map-scroll">
              <div
                className="matrix"
                style={{
                  gridTemplateColumns:
                    "minmax(92px, min(18%, 154px)) repeat(" +
                    times.length +
                    ",minmax(62px,1fr)) 88px",
                }}
              >
                <span>Гейт</span>
                {times.map((d, i) => {
                  const label = dayHeader(d);
                  return (
                    <MapButton
                      className="day"
                      data-selected={point?.day === d}
                      aria-label={"За " + formatDate(d)}
                      hint={dateRange(d) + " · " + countLabel(dailyTotals[i])}
                      key={d}
                      aria-pressed={point?.day === d && !point.g}
                      onClick={() => press(0, d)}
                    >
                      {label.date}
                      <span>{label.weekday}</span>
                    </MapButton>
                  );
                })}
                <span>
                  За период <ArrowDown size={12} />
                </span>
                {perGate.map(({ g, n, cells }) => (
                  <div className="map-row" key={g}>
                    <MapButton
                      hint={gate(g) + " · " + period + " · " + countLabel(n)}
                      className="map-gate"
                      data-selected={point?.g === g}
                      aria-pressed={point?.g === g && !point.day}
                      onClick={() => press(g, "")}
                    >
                      {gate(g)}
                    </MapButton>
                    {cells.map((v, i) => {
                      const d = times[i],
                        index = v ? Math.ceil((5 * v) / peak) : 0;
                      return (
                        <MapButton
                          className="map-cell"
                          hint={
                            gate(g) +
                            " · " +
                            dateRange(d) +
                            " · " +
                            (v === null ? "Нет данных" : countLabel(v))
                          }
                          data-muted={
                            !!point &&
                            ((!!point.g && point.g !== g) ||
                              (!!point.day && point.day !== d))
                          }
                          key={d}
                          disabled={v === null}
                          aria-label={
                            gate(g) +
                            " · " +
                            formatDate(d) +
                            " · " +
                            (v === null ? "Нет данных" : v)
                          }
                          aria-pressed={point?.day === d && point.g === g}
                          onClick={() => press(g, d)}
                          style={{
                            background: v === null ? "transparent" : hue[index],
                            color:
                              index >= 4
                                ? "white"
                                : index
                                  ? "#144384"
                                  : "#8190a6",
                          }}
                        >
                          {v ?? "—"}
                        </MapButton>
                      );
                    })}
                    <MapButton
                      className="row-total"
                      hint={gate(g) + " · " + period + " · " + countLabel(n)}
                      aria-label={gate(g) + " за период · " + num(n)}
                      aria-pressed={point?.g === g && !point.day}
                      onClick={() => press(g, "")}
                    >
                      {num(n)}
                    </MapButton>
                  </div>
                ))}
                {gates.length > 1 && (
                  <>
                    <span className="total-label">За день</span>
                    {times.map((d, i) => (
                      <MapButton
                        key={d}
                        className="day-total"
                        hint={dateRange(d) + " · " + countLabel(dailyTotals[i])}
                        aria-pressed={point?.day === d && !point.g}
                        aria-label={
                          formatDate(d) +
                          " · " +
                          num(dailyTotals[i]) +
                          " за день"
                        }
                        onClick={() => press(0, d)}
                      >
                        {num(dailyTotals[i])}
                      </MapButton>
                    ))}
                    <span className="grand-total">{num(rows.length)}</span>
                  </>
                )}
              </div>
            </div>
          )}
          <p className="map-guide">
            {oneDay
              ? "Выберите гейт"
              : gates.length === 1
                ? "Выберите день"
                : "Выберите дату, гейт или ячейку"}
            , чтобы отфильтровать типы и записи.
            {perGate.some((r) => r.cells.includes(null)) &&
              " Прочерк — нет данных."}
          </p>
        </div>
      )}
      <div className="patterns">
        <div className="map-title">
          <h2>Типы {what}</h2>
          <span className="map-count">{countLabel(subset.length)}</span>
        </div>
        <div className="pattern-scope" aria-live="polite">
          <span>{scope}</span>
          {single && coverage && <span>{coverage}</span>}
          {point && (
            <button
              className="current-spot"
              aria-label="Снять выбор на карте"
              onClick={() => focus(null)}
            >
              <X size={14} /> Снять выбор
            </button>
          )}
        </div>
        <div className="topic-list">
          {groups.map(({ title, items }) => (
            <button
              key={title}
              className="topic"
              aria-pressed={topic === title}
              onClick={() => pick(topic === title ? "" : title)}
            >
              <div>
                <b>{title}</b>
                <strong>{num(items.length)}</strong>
              </div>
              <div className="topic-track">
                <i
                  style={{ width: (100 * items.length) / subset.length + "%" }}
                />
              </div>
              <div>
                <span>{description(items)}</span>
                <span>{pct(items.length, subset.length)}</span>
              </div>
            </button>
          ))}
        </div>
        {anomalies && groups.length > 0 && (
          <p className="anomaly-note">
            У одного прохода может быть несколько типов аномалий.
          </p>
        )}
        {!groups.length && (
          <div className="empty">Нет {what} в этой выборке</div>
        )}
      </div>
    </div>
  );
}

type Test = (r: Entry) => boolean;
export function PassageStats({
  visits,
  drill,
}: {
  visits: Entry[];
  drill: (title: string, fn: Test) => void;
}) {
  const [mode, set] = useState("Этапы");
  const n = visits.length;
  const time = timing(visits.filter(successful));
  function row(title: string, fn: Test) {
    const count = visits.filter(fn).length;
    return (
      <button
        key={title}
        className="process-line"
        disabled={!count}
        onClick={() => drill(title, fn)}
      >
        <span>{title}</span>
        <div>
          <i style={{ width: (n ? (100 * count) / n : 0) + "%" }} />
        </div>
        <b>{num(count)}</b>
        <small>{pct(count, n)}</small>
      </button>
    );
  }
  return (
    <div className="process-panel">
      <div className="process-main">
        <SegmentedControl
          size="xs"
          radius={10}
          value={mode}
          onChange={set}
          data={["Этапы", "Документ", "Лицо", "Время"]}
        />
        {mode === "Этапы" ? (
          <>
            {row("Документ прочитан", doc)}
            {row("Есть посадочный", (r) => r.pass!.boarding)}
            {row("Есть вердикт лица", face)}
            {row("Прошли гейт", successful)}
            {row("С первой попытки", first)}
          </>
        ) : mode === "Документ" ? (
          <>
            {[1, 2, 3].map((i) =>
              row(
                i === 1 ? "За одну попытку" : "Не более " + i + " попыток",
                (r) => doc(r) && r.pass!.attempts <= i,
              ),
            )}
            {row("4 и более попыток", (r) => r.pass!.attempts >= 4)}
            {row("Не прочитан", (r) => !doc(r))}
          </>
        ) : mode === "Лицо" ? (
          <>
            {row("Проверка пройдена", (r) => r.pass?.face === "pass")}
            {row("Отказ", (r) => r.pass?.face === "fail")}
            {row("Нет вердикта", (r) => !face(r))}
          </>
        ) : (
          <div className="time-list">
            <p>Успешные проходы, секунды</p>
            {["Среднее", "Минимум", "P90", "P95", "Максимум"].map((t, i) => (
              <span key={t}>
                {t}
                <b>{time.length ? num(time[i]) : "—"}</b>
              </span>
            ))}
          </div>
        )}
      </div>
      <div className="process-stop">
        <h2>Где прервался проход</h2>
        <p>Доля от всех проходов за период</p>
        {reasons.map((s, i) => row(s, (r) => reason(r.pass!) === i))}
        {row("Итоговый отказ", (r) => r.pass?.result === "fail")}
      </div>
    </div>
  );
}
