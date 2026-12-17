import { createContext, useContext } from "react";
import { gates, gateName } from "./logData";
export const fields = [
  ["Общие параметры", "Название гейта", "name"],
  ["Общие параметры", "Адрес сервера", "host"],
  ["Общие параметры", "Порт", "port"],
  ["Параметры подключения", "Таймаут соединения (сек)", "timeout"],
  ["Параметры подключения", "Количество попыток", "attempts"],
  ["Безопасность", "Использовать SSL", "ssl"],
  ["Безопасность", "Ключ сертификата", "file"],
] as const;
export type FieldKind = (typeof fields)[number][2];
export const key = "qgate.preferences.v2";
const seed = [0, ...gates].map((g) => [
  g ? gateName(g) : "Стандарт",
  "192.168.1.10",
  "8080",
  "30",
  "3",
  "Включено",
  "cert.pem",
]);
export const GateNames = createContext(seed.map((row) => row[0]));
export function useGateName() {
  const names = useContext(GateNames);
  return (g: number) => names[g];
}
export function validate(type: FieldKind, value: string) {
  if (!value.trim()) return "Заполните поле";
  if (value.trim() !== value) return "Удалите пробелы по краям";
  if (type === "host") {
    const parts = value.split(".");
    const valid = /^[0-9.]+$/.test(value)
      ? parts.length === 4 &&
        parts.every((p) => /^\d{1,3}$/.test(p) && Number(p) <= 255)
      : value.length <= 253 &&
        parts.every((p) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(p));
    if (!valid) return "Укажите IPv4 или имя сервера без порта";
  }
  if (
    type === "port" &&
    (!/^\d+$/.test(value) || Number(value) < 1 || Number(value) > 65535)
  )
    return "Допустимый порт от 1 до 65535";
  if (
    (type === "timeout" || type === "attempts") &&
    (!/^\d+$/.test(value) ||
      !Number.isSafeInteger(Number(value)) ||
      Number(value) < 1)
  )
    return "Введите целое число от 1";
  if (type === "ssl" && value !== "Включено" && value !== "Выключено")
    return "Выберите значение";
  if (
    type === "file" &&
    (/[\\/\r\n]/.test(value) ||
      value.includes("-----BEGIN") ||
      value === "." ||
      value === "..")
  )
    return "Введите только имя файла";
}
export function readSettings(): string[][] {
  try {
    const stored = JSON.parse(localStorage.getItem(key) || "null");
    if (
      Array.isArray(stored) &&
      stored.length === seed.length &&
      stored.every(
        (row) =>
          Array.isArray(row) &&
          row.length === fields.length &&
          fields.every(
            ([, , type], i) =>
              typeof row[i] === "string" && !validate(type, row[i]),
          ),
      )
    ) {
      stored[0][0] = seed[0][0];
      return stored;
    }
  } catch {}
  return seed;
}
