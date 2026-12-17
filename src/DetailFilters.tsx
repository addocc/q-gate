import { useState } from "react";
import {
  Button,
  Drawer,
  Group,
  NumberInput,
  Pill,
  SegmentedControl,
  Select,
  Stack,
} from "@mantine/core";
import { ListFilter } from "lucide-react";
import { SearchField } from "./FilterBar";
import { anomalyRules, num, type Passage, type Entry } from "./analysisData";

export const emptyDetails = {
  anomaly: "",
  result: "",
  document: "",
  attempts: "",
  boarding: "",
  face: "",
  min: "",
  max: "",
};
type Filters = typeof emptyDetails;
const definitions = {
  anomaly: [
    "Тип аномалии",
    Object.fromEntries(anomalyRules.map((r) => [r.label, r.label])),
  ],
  result: [
    "Итог прохода",
    { pass: "Успех", fail: "Отказ", none: "Не завершён" },
  ],
  document: ["Документ", { yes: "Прочитан", no: "Не прочитан" }],
  boarding: ["Посадочный", { yes: "Есть", no: "Нет" }],
  face: [
    "Распознавание лица",
    { pass: "Успех", fail: "Отказ", none: "Нет вердикта" },
  ],
} as const;
type Choice = keyof typeof definitions;
const options = (key: Choice) =>
  Object.entries(definitions[key][1]).map(([value, label]) => ({
    value,
    label,
  }));
export function fits(p: Passage, f: Filters) {
  return (
    (!f.anomaly ||
      anomalyRules.some((rule) => rule.label === f.anomaly && rule.test(p))) &&
    (!f.result || p.result === f.result) &&
    (!f.document || p.attempts > 0 === (f.document === "yes")) &&
    (!f.attempts ||
      (f.attempts === "4+"
        ? p.attempts >= 4
        : p.attempts === Number(f.attempts))) &&
    (!f.boarding || p.boarding === (f.boarding === "yes")) &&
    (!f.face || p.face === f.face) &&
    (!f.min || p.seconds >= Number(f.min)) &&
    (!f.max || p.seconds <= Number(f.max))
  );
}
type Props = {
  value: Filters;
  apply: (f: Filters) => void;
  rows: Entry[];
  query: string;
  search: (q: string) => void;
  anomalies?: boolean;
  slice?: string;
  clearSlice: () => void;
};
export function DetailFilters({
  value,
  apply,
  rows,
  query,
  search,
  anomalies = false,
  slice,
  clearSlice,
}: Props) {
  const [open, toggle] = useState(false);
  const [draft, set] = useState(value);
  const invalid = !!(
    draft.min &&
    draft.max &&
    Number(draft.min) > Number(draft.max)
  );
  const tags: { title: string; clear: () => void }[] = [];
  for (const key of Object.keys(definitions) as Choice[]) {
    if (value[key])
      tags.push({
        title:
          definitions[key][0] +
          " · " +
          options(key).find((o) => o.value === value[key])?.label,
        clear: () => apply({ ...value, [key]: "" }),
      });
  }
  if (value.attempts)
    tags.push({
      title: "Попытки · " + value.attempts,
      clear: () => apply({ ...value, attempts: "" }),
    });
  if (value.min || value.max)
    tags.push({
      title:
        "Время · " +
        [value.min && "от " + value.min, value.max && "до " + value.max]
          .filter(Boolean)
          .join(" ") +
        " с",
      clear: () => apply({ ...value, min: "", max: "" }),
    });
  const preview =
    open && !invalid ? rows.filter((r) => fits(r.pass!, draft)).length : 0;
  function field(key: Choice, quick = false) {
    const current = quick ? value : draft;
    return (
      <Select
        label={definitions[key][0]}
        data={[{ value: "all", label: "Все" }, ...options(key)]}
        value={current[key] || "all"}
        allowDeselect={false}
        onChange={(v) => {
          const next = { ...current, [key]: v === "all" ? "" : v || "" };
          if (key === "document" && v === "no") next.attempts = "";
          if (quick) apply(next);
          else set(next);
        }}
      />
    );
  }
  return (
    <>
      <div
        className={
          anomalies ? "detail-controls anomaly-controls" : "detail-controls"
        }
      >
        <SearchField
          query={query}
          onQuery={search}
          placeholder="Гейт, ID, итог или файл"
        />
        {anomalies && field("anomaly", true)}
        {field("result", true)}
        <Button
          h={44}
          variant={tags.length ? "light" : "default"}
          leftSection={<ListFilter size={17} />}
          onClick={() => {
            set(value);
            toggle(true);
          }}
        >
          Фильтры{tags.length ? " · " + tags.length : ""}
        </Button>
      </div>
      {(tags.length > 0 || slice) && (
        <Group gap={8} mb={16}>
          {slice && (
            <Pill
              withRemoveButton
              onRemove={clearSlice}
              removeButtonProps={{
                "aria-hidden": false,
                tabIndex: 0,
                "aria-label": "Снять фильтр по этапу",
              }}
            >
              {slice}
            </Pill>
          )}
          {tags.map((t) => (
            <Pill
              key={t.title}
              withRemoveButton
              onRemove={t.clear}
              removeButtonProps={{
                "aria-hidden": false,
                tabIndex: 0,
                "aria-label": "Убрать " + t.title,
              }}
            >
              {t.title}
            </Pill>
          ))}
          <Button
            size="compact-xs"
            variant="subtle"
            onClick={() => {
              apply(emptyDetails);
              clearSlice();
            }}
          >
            Сбросить условия
          </Button>
        </Group>
      )}
      <Drawer
        position="right"
        size={410}
        opened={open}
        onClose={() => toggle(false)}
        title={anomalies ? "Фильтры аномалий" : "Фильтры проходов"}
        closeButtonProps={{ "aria-label": "Закрыть фильтры" }}
      >
        <Stack gap={19} className="detail-editor">
          {anomalies && field("anomaly")}
          {field("result")}
          {field("document")}
          <div>
            <div className="detail-label">Попытки чтения</div>
            <SegmentedControl
              fullWidth
              radius={10}
              disabled={draft.document === "no"}
              value={draft.attempts || "Все"}
              data={["Все", "1", "2", "3", "4+"]}
              onChange={(v) =>
                set({ ...draft, attempts: v === "Все" ? "" : v })
              }
            />
          </div>
          {field("boarding")}
          {field("face")}
          <div>
            <div className="detail-label">Время прохода, с</div>
            <Group grow gap={10}>
              {(["min", "max"] as const).map((k, i) => (
                <NumberInput
                  key={k}
                  aria-label={i ? "До" : "От"}
                  placeholder={i ? "До" : "От"}
                  min={0}
                  allowNegative={false}
                  decimalSeparator=","
                  allowedDecimalSeparators={[",", "."]}
                  value={draft[k] === "" ? "" : draft[k]}
                  onChange={(v) => set({ ...draft, [k]: String(v) })}
                />
              ))}
            </Group>
            {invalid && <div role="alert">Верхняя граница меньше нижней</div>}
          </div>
          <Group justify="space-between" mt={4}>
            <Button variant="subtle" onClick={() => set(emptyDetails)}>
              Сбросить
            </Button>
            <Button
              disabled={invalid}
              onClick={() => {
                apply(draft);
                toggle(false);
              }}
            >
              Показать · {num(preview)}
            </Button>
          </Group>
        </Stack>
      </Drawer>
    </>
  );
}
