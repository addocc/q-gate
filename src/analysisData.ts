import type { Log } from "./logData";
export type Passage = {
  id: string;
  direction: "in" | "out";
  attempts: number;
  boarding: boolean;
  face: "pass" | "fail" | "none";
  result: "pass" | "fail" | "none";
  seconds: number;
};
export type Entry = {
  raw: string;
  file: string;
  line: number;
  date: string;
  time: string;
  gate: number;
  level: string;
  http: number;
  pass?: Passage;
};
export type Source = Pick<Log, "path" | "lines" | "gate">;
export function parseFiles(files: Source[]) {
  const entries: Entry[] = [];
  for (const file of files)
    file.lines.forEach((raw, i) => {
      if (!raw.trim()) return;
      const match = raw.match(/^(\d{4}-\d\d-\d\d)[ T](\d\d:\d\d:\d\d)/);
      const level =
        raw.match(/\b(INFO|WARN|ERROR|DEBUG|FATAL)\b/i)?.[1].toUpperCase() ||
        "—";
      const http = Number(
        raw.match(
          /\b(?:HTTP(?:\/\d(?:\.\d)?)?|status)[ :=]+([1-5]\d\d)\b/i,
        )?.[1] || 0,
      );
      const gate = Number(
        raw.match(/\bgate[-_= ]0*(\d+)\b/i)?.[1] || file.gate,
      );
      const row: Entry = {
        raw,
        file: file.path,
        line: i + 1,
        date: match?.[1] || "",
        time: match?.[2] || "",
        gate,
        level,
        http,
      };
      const pos = raw.indexOf("passage={");
      if (pos >= 0)
        try {
          const p = JSON.parse(raw.slice(pos + 8));
          const valid = ["pass", "fail", "none"];
          if (
            typeof p.id === "string" &&
            p.id &&
            ["in", "out"].includes(p.direction) &&
            Number.isInteger(p.attempts) &&
            p.attempts >= 0 &&
            typeof p.boarding === "boolean" &&
            valid.includes(p.face) &&
            valid.includes(p.result) &&
            Number.isFinite(p.seconds) &&
            p.seconds >= 0
          )
            row.pass = p;
        } catch {}
      entries.push(row);
    });
  return entries.sort((a, b) =>
    (b.date + b.time).localeCompare(a.date + a.time),
  );
}
export const isError = (r: Entry) =>
  r.level === "ERROR" || r.level === "FATAL" || r.http >= 400;
export const reasons = [
  "Документ не прочитан",
  "Нет рейса или посадочного",
  "Нет вердикта лица",
  "Нет финального вердикта",
];
export function reason(p: Passage) {
  if (!p.attempts) return 0;
  if (!p.boarding) return 1;
  if (p.face === "none") return 2;
  if (p.result === "none") return 3;
  return -1;
}
export const anomalyRules = [
  { label: "Дольше 30 с", test: (p: Passage) => p.seconds > 30 },
  { label: "4+ попытки", test: (p: Passage) => p.attempts >= 4 },
  { label: "Нет итога", test: (p: Passage) => p.result === "none" },
  {
    label: "Расхождение вердиктов",
    test: (p: Passage) => p.result === "pass" && p.face !== "pass",
  },
];
export const anomaly = (r: Entry) =>
  r.pass
    ? anomalyRules
        .filter((rule) => rule.test(r.pass!))
        .map((rule) => rule.label)
        .join(" · ")
    : "";
export const direction = (p?: Passage) =>
  !p ? "—" : p.direction === "in" ? "Прилёт" : "Вылет";
export const verdict = (v?: string) =>
  v === "pass" ? "Успех" : v === "fail" ? "Отказ" : "Нет вердикта";
export const num = (v: number) =>
  v.toLocaleString("ru-RU", { maximumFractionDigits: 1 });
export const pct = (n: number, d: number) =>
  d ? num((100 * n) / d) + " %" : "—";
export function timing(p: Entry[]) {
  const sorted = p.map((r) => r.pass!.seconds).sort((a, b) => a - b);
  const q = (k: number) => sorted[Math.ceil(k * sorted.length) - 1];
  return sorted.length
    ? [
        sorted.reduce((a, b) => a + b, 0) / sorted.length,
        sorted[0],
        q(0.9),
        q(0.95),
        sorted[sorted.length - 1],
      ]
    : [];
}
export const successful = (r: Entry) => r.pass?.result === "pass";
export const first = (r: Entry) => successful(r) && r.pass?.attempts === 1;
export const doc = (r: Entry) => !!r.pass?.attempts;
export const face = (r: Entry) => !!r.pass && r.pass.face !== "none";
