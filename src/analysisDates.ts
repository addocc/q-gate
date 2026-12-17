const dateLabel = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
const columnLabel = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
const weekday = new Intl.DateTimeFormat("ru-RU", {
  weekday: "short",
  timeZone: "UTC",
});

export function dayHeader(day: string) {
  if (!day) return { date: "Без даты", weekday: "" };
  const date = new Date(day);
  return {
    date: columnLabel.format(date).replace(/\.$/, ""),
    weekday: weekday.format(date),
  };
}

export function dateRange(from: string, to = from) {
  if (!from || !to) return "Все даты";
  return dateLabel
    .formatRange(new Date(from), new Date(to))
    .replace(/\s*г\.$/, "")
    .replace(/^(\d+)\s+–\s+(\d+)/, "$1–$2");
}
