import { zipSync, strToU8 } from "fflate";
export const gates = Array.from({ length: 9 }, (_, i) => i + 1);
export const gateName = (id: number) => "Гейт " + id;
export const formatDate = (date: string) => date.split("-").reverse().join(".");
const pad = (n: number) => String(n).padStart(2, "0");
const sources = [
  [
    "station",
    "Обновление состояния",
    "Замедленный ответ сервиса",
    "Сервис не отвечает",
  ],
  [
    "display",
    "Экран обновлён",
    "Повторная загрузка шрифта",
    "Ошибка загрузки изображения",
  ],
  [
    "sync",
    "Синхронизация завершена",
    "Повторная отправка",
    "Превышено время ожидания",
  ],
];
export const levels = ["INFO", "WARN", "ERROR"];
export const dates = Array.from({ length: 7 }, (_, i) => "2026-12-" + (17 - i));
// Stable local fixtures. Counts and sizes come from the downloadable records.
export const logs = dates
  .flatMap((date, d) =>
    gates.flatMap((gate) =>
      sources.map(([source, ...messages], index) => {
        const key = gate * 73 + d * 41 + index * 11;
        const hour = 17 - index * 4,
          minute = 59 - ((gate * 7 + index * 13) % 56);
        const time = pad(hour) + ":" + pad(minute);
        const name = source + "_" + date + ".log";
        const path = "gate-" + pad(gate) + "/" + name;
        const counts = [0, 0, 0];
        const lines = Array.from(
          { length: 48 + ((key * 31) % 173) },
          (_, i) => {
            const level =
              key % (gate === 5 ? 2 : gate === 3 ? 9 : 5) === 0 &&
              i % (gate === 5 ? 36 : 61) === 8
                ? 2
                : key % 3 !== 1 && i % 39 === 5
                  ? 1
                  : 0;
            counts[level]++;
            const t = pad(hour - 1) + ":" + pad(minute) + ":00";
            const clock = new Date(Date.parse(date + "T" + t + "Z") + i * 12000)
              .toISOString()
              .slice(11, 19);
            let suffix =
              source === "sync" ? " HTTP " + (level === 2 ? 503 : 200) : "";
            // A single structured event describes one visit, without personal data.
            if (source === "station" && i % 3 === 0) {
              const n = ((gate * 10000 + d * 500 + i) * 7919) % 10007;
              const attempts =
                n < 210 ? 0 : n < 8400 ? 1 : n < 9550 ? 2 : n < 9850 ? 3 : 4;
              const boarding = !!attempts && n % 43 !== 0;
              const face =
                !boarding || n % 37 === 0
                  ? "none"
                  : n % 23 === 0
                    ? "fail"
                    : "pass";
              const result =
                face === "none" || n % 71 === 0
                  ? "none"
                  : face === "fail" || n % 61 === 0
                    ? "fail"
                    : "pass";
              suffix =
                " passage=" +
                JSON.stringify({
                  id:
                    date.replaceAll("-", "") +
                    "-" +
                    pad(gate) +
                    "-" +
                    String(i).padStart(3, "0"),
                  direction: n % 2 ? "in" : "out",
                  attempts,
                  boarding,
                  face,
                  result,
                  seconds:
                    (72 + (n % 99) + attempts * 17 + (n % 53 === 0 ? 250 : 0)) /
                    10,
                });
            }
            return (
              date +
              " " +
              clock +
              " " +
              levels[level] +
              " gate-" +
              pad(gate) +
              " " +
              source +
              " " +
              messages[level] +
              suffix
            );
          },
        );
        const content = lines.join("\n") + "\n";
        return {
          name,
          gate,
          path,
          date,
          time,
          lines,
          counts,
          content,
          size: strToU8(content).length,
        };
      }),
    ),
  )
  .sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
export type Log = (typeof logs)[number];
export const bytes = (n: number) =>
  n < 1024
    ? n + " Б"
    : (n / (n < 1048576 ? 1024 : 1048576)).toLocaleString("ru-RU", {
        maximumFractionDigits: 1,
      }) + (n < 1048576 ? " КБ" : " МБ");
export function saveLogs(files: Log[]) {
  if (!files.length) return;
  const single = files.length === 1;
  const data = single
    ? strToU8(files[0].content)
    : zipSync(
        Object.fromEntries(files.map((f) => [f.path, strToU8(f.content)])),
      );
  const url = URL.createObjectURL(
    new Blob([new Uint8Array(data)], {
      type: single ? "text/plain;charset=utf-8" : "application/zip",
    }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = single
    ? files[0].path.replace("/", "_")
    : "Q-Gate-logs-" + files.length + ".zip";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
