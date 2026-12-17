import { useNoticeActions } from "./Notices";
import { useState, useEffect } from "react";
import {
  ActionIcon,
  Button,
  Checkbox,
  Group,
  Modal,
  Popover,
  Tooltip,
} from "@mantine/core";
import {
  DoorOpen,
  ListChecks,
  ChevronRight,
  X,
  SlidersHorizontal,
  PanelsTopLeft,
  ArrowRight,
  ChevronDown,
  Undo2,
  RotateCcw,
} from "lucide-react";
import { gates } from "./logData";
import { useGateName, key, fields, validate } from "./settings";
import { SettingInput } from "./SettingInput";
import "./config.css";
export function Config({
  data,
  save,
}: {
  data: string[][];
  save: (next: string[][]) => void;
}) {
  const label = useGateName();
  const [scope, pick] = useState([1]);
  const [reference, tab] = useState(false);
  const [draft, edit] = useState<Record<number, string>>({});
  const [multi, setMulti] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const { notify, dismissSuccess } = useNoticeActions();
  const [pending, ask] = useState<{
    ids: number[];
    ref: boolean;
    multi: boolean;
  } | null>(null);
  const target = reference ? [0] : scope;
  const mismatch = (g: number, i: number) =>
    i !== 0 && data[g][i] !== data[0][i];
  // Compare the whole saved configuration against the standard before edits.
  const standardGates = gates.filter(
    (g) => !fields.some((_, i) => mismatch(g, i)),
  );
  const standardCount = standardGates.length + " из " + gates.length;
  const differs = (i: number) => target.some((g) => mismatch(g, i));
  function changesFor(values: Record<number, string>) {
    return target.flatMap((g) =>
      fields.flatMap(([, name], i) =>
        values[i] !== undefined && values[i] !== data[g][i]
          ? [{ g, i, name, old: data[g][i], value: values[i] }]
          : [],
      ),
    );
  }
  const differences = fields.map((_, i) => i).filter(differs);
  const standardValues = Object.fromEntries(
    differences.map((i) => [i, data[0][i]]),
  );
  const pendingFields = fields
    .filter(
      (_, i) => i > 0 && draft[i] !== undefined && draft[i] !== data[0][i],
    )
    .map(([, name]) => name);
  const canRestore =
    !reference &&
    !!scope.length &&
    (differences.length > 0 || pendingFields.length > 0);
  const edits = changesFor(draft);
  const changes = restoring ? changesFor(standardValues) : edits;
  const affected = [...new Set(changes.map((c) => c.g))];
  const dirty = edits.length > 0;
  const errors = fields.map(([, , type], i) => {
    if (draft[i] === undefined) return;
    if (
      type === "name" &&
      gates.some(
        (g) =>
          g !== target[0] &&
          label(g).toLowerCase() === draft[i].trim().toLowerCase(),
      )
    )
      return "Такое название уже используется";
    return validate(type, draft[i]);
  });
  const invalid = errors.some(Boolean);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  function switchTo(
    ids: number[],
    ref: boolean,
    force = false,
    multiple = multi,
  ) {
    if (!force && dirty) {
      ask({ ids, ref, multi: multiple });
      return;
    }
    setMulti(multiple);
    pick([...ids].sort((a, b) => a - b));
    tab(ref);
    edit({});
    ask(null);
  }
  function patch(i: number, value?: string) {
    dismissSuccess();
    const next = { ...draft };
    if (value === undefined || target.every((g) => data[g][i] === value))
      delete next[i];
    else next[i] = value;
    edit(next);
  }
  function apply() {
    if (restoring ? !canRestore : invalid || !dirty) return;
    if (restoring) {
      edit(draft[0] === undefined ? {} : { 0: draft[0] });
    } else {
      edit({});
    }
    setRestoring(false);
    if (!changes.length) {
      notify("Правки отменены", "Настройки совпадают со стандартом");
      return;
    }
    const next = data.map((row) => [...row]);
    for (const { g, i, value } of changes) next[g][i] = value;
    if (reference) {
      for (const g of standardGates) {
        next[g] = [data[g][0], ...next[0].slice(1)];
      }
    }
    const detail =
      affected.length > 3
        ? "Гейтов обновлено · " + affected.length
        : affected.map((g) => next[g][0]).join(", ");
    try {
      localStorage.setItem(key, JSON.stringify(next));
      if (reference)
        notify("Стандарт обновлён", "Обновлено гейтов · " + standardCount);
      else
        notify(
          restoring
            ? "Настройки возвращены к стандарту"
            : "Изменения сохранены",
          detail,
        );
    } catch {
      notify(
        "Не удалось сохранить настройки",
        "Изменения доступны до перезагрузки страницы",
        true,
      );
    }
    save(next);
  }
  const visible = fields
    .map((_, i) => i)
    .filter((i) => i !== 0 || (!reference && !multi));
  const groups = [...new Set(visible.map((i) => fields[i][0]))];
  const title = reference
    ? "Стандарт настроек"
    : multi
      ? "Выбрано гейтов · " + scope.length
      : label(scope[0]);
  function toggleGate(g: number) {
    switchTo(
      scope.includes(g) ? scope.filter((id) => id !== g) : [...scope, g],
      false,
    );
  }
  function gateValues(i: number) {
    const byValue = new Map<string, string[]>();
    for (const g of target) {
      const value = data[g][i];
      if (!byValue.has(value)) byValue.set(value, []);
      byValue.get(value)!.push(label(g));
    }
    return [...byValue].map(([value, names]) => (
      <div key={value} className="value-group">
        <strong>{value}</strong>
        {byValue.size > 1 && <small>{names.join(", ")}</small>}
      </div>
    ));
  }
  function renderField(i: number) {
    const [, name, kind] = fields[i];
    const mixed = target.some((g) => data[g][i] !== data[target[0]][i]);
    const changed = draft[i] !== undefined;
    const standard = data[0][i];
    const showStandard =
      !reference &&
      kind !== "name" &&
      (changed ? draft[i] !== standard : differs(i));
    return (
      <div
        key={i}
        className={"config-field " + kind + (changed ? " edited" : "")}
      >
        <div className="field-label">
          <span>{name}</span>
          {changed && (
            <Tooltip label="Отменить правку">
              <ActionIcon
                size={22}
                variant="subtle"
                aria-label={"Отменить · " + name}
                onClick={() => patch(i)}
              >
                <Undo2 size={15} />
              </ActionIcon>
            </Tooltip>
          )}
        </div>
        <div className="setting-control">
          <SettingInput
            name={name}
            kind={kind}
            mixed={mixed}
            error={errors[i]}
            value={draft[i] ?? (mixed ? "" : data[target[0]][i])}
            onChange={(v) => patch(i, v)}
          />
        </div>
        {showStandard && (
          <Tooltip
            label={
              multi
                ? "Подставить для выбранных гейтов"
                : "Подставить значение стандарта"
            }
            openDelay={350}
          >
            <button
              type="button"
              className="standard-hint"
              aria-label={name + " · Подставить стандарт — " + standard}
              onClick={() => patch(i, standard)}
            >
              Стандарт — <span>{standard}</span>
            </button>
          </Tooltip>
        )}
        {mixed && (
          <Popover
            width={245}
            shadow="md"
            radius={12}
            position="bottom-start"
            withArrow
          >
            <Popover.Target>
              <button className="mixed-values">
                {changed ? "До изменения" : "Разные значения"}{" "}
                <ChevronDown size={14} />
              </button>
            </Popover.Target>
            <Popover.Dropdown className="value-list">
              {gateValues(i)}
            </Popover.Dropdown>
          </Popover>
        )}
      </div>
    );
  }
  return (
    <div className="desk config">
      <div className="desk-title log-title">
        <h1>Конфигурации</h1>
        <div className="tabs">
          <button
            aria-pressed={!reference}
            onClick={() => reference && switchTo(scope, false)}
          >
            <SlidersHorizontal size={17} />
            Гейты
          </button>
          <button
            aria-pressed={reference}
            onClick={() => !reference && switchTo(scope, true)}
          >
            <PanelsTopLeft size={17} />
            Стандарт
          </button>
        </div>
      </div>
      <div className={reference ? "config-reference" : "config-layout"}>
        {!reference && (
          <aside className="sheet gate-picker">
            <div className="picker-head">
              <h2>Гейты</h2>
              <button
                className="pick-mode"
                aria-pressed={multi}
                onClick={() =>
                  switchTo(
                    multi ? [scope[0] ?? 1] : scope,
                    false,
                    false,
                    !multi,
                  )
                }
              >
                {multi ? (
                  <>
                    <X size={15} />
                    По одному
                  </>
                ) : (
                  <>
                    <ListChecks size={17} />
                    Выбрать несколько
                  </>
                )}
              </button>
            </div>
            {multi && (
              <Checkbox
                className="all-gates"
                label="Выбрать все"
                size="sm"
                checked={scope.length === gates.length}
                indeterminate={scope.length > 0 && scope.length < gates.length}
                onChange={() =>
                  switchTo(
                    scope.length === gates.length ? [] : [...gates],
                    false,
                  )
                }
              />
            )}
            <div className="picker-list">
              {gates.map((g) => {
                const n = fields.filter((_, i) => mismatch(g, i)).length;
                const selected = scope.includes(g);
                const differenceLabel =
                  n +
                  " " +
                  (n === 1 ? "отличие" : n < 5 ? "отличия" : "отличий");
                const hint = differenceLabel + " от стандарта";
                const content = (
                  <>
                    <span className="gate-label" title={label(g)}>
                      {label(g)}
                    </span>
                    {n > 0 && (
                      <span
                        className="config-difference"
                        aria-label={hint}
                        title={hint}
                      >
                        {differenceLabel}
                      </span>
                    )}
                  </>
                );
                return multi ? (
                  <label className="gate-option" key={g} data-picked={selected}>
                    <Checkbox
                      size="sm"
                      aria-label={"Выбрать " + label(g)}
                      checked={selected}
                      onChange={() => toggleGate(g)}
                    />
                    {content}
                  </label>
                ) : (
                  <button
                    key={g}
                    className="gate-option"
                    aria-pressed={selected}
                    data-picked={selected}
                    onClick={() => !selected && switchTo([g], false)}
                  >
                    <DoorOpen size={17} aria-hidden />
                    {content}
                    {selected && <ChevronRight size={16} />}
                  </button>
                );
              })}
            </div>
          </aside>
        )}
        <section className="sheet config-editor">
          {!target.length ? (
            <div className="empty">Выберите гейты для настройки</div>
          ) : (
            <>
              <div className="config-top">
                <div className="config-heading">
                  <h2>{title}</h2>
                  {reference && (
                    <p>
                      Изменения получат только гейты, которые сейчас полностью
                      совпадают со стандартом.
                    </p>
                  )}
                  {!reference && multi && (
                    <p>
                      Для выбранных гейтов изменятся только отредактированные
                      поля.
                    </p>
                  )}
                </div>
                {!reference && (
                  <Group className="config-tools" gap={8}>
                    <Tooltip
                      disabled={canRestore}
                      label="Все параметры уже совпадают со стандартом"
                      multiline
                      w={220}
                    >
                      <span>
                        <Button
                          variant="default"
                          disabled={!canRestore}
                          leftSection={<RotateCcw size={16} />}
                          onClick={() => {
                            setRestoring(true);
                          }}
                        >
                          Вернуть к стандарту
                        </Button>
                      </span>
                    </Tooltip>
                  </Group>
                )}
              </div>
              {groups.map((group) => (
                <section key={group} className="field-group">
                  <h3>{group}</h3>
                  <div className="config-fields">
                    {visible
                      .filter((i) => fields[i][0] === group)
                      .map(renderField)}
                  </div>
                </section>
              ))}
            </>
          )}
          {dirty && (
            <div className="config-actions">
              <span>
                {invalid
                  ? "Проверьте значения полей"
                  : "Изменено полей · " +
                    Object.keys(draft).length +
                    (reference
                      ? "   /   Гейтов к обновлению · " + standardCount
                      : multi
                        ? "   /   Гейтов · " + affected.length
                        : "")}
              </span>
              <Button variant="default" onClick={() => edit({})}>
                Отменить
              </Button>
              <Button disabled={invalid} onClick={apply}>
                Сохранить изменения
              </Button>
            </div>
          )}
        </section>
      </div>
      <Modal
        opened={restoring}
        onClose={() => setRestoring(false)}
        title="Вернуть настройки к стандарту?"
        size="lg"
        radius={20}
        centered
      >
        <div className="review">
          <div className="restore-summary">
            {affected.length > 0 ? (
              <p>
                {scope.length > 1
                  ? "Гейтов с изменениями · " +
                    affected.length +
                    " из " +
                    scope.length +
                    ". "
                  : ""}
                {scope.length === 1
                  ? "Название гейта сохранится."
                  : "Названия гейтов сохранятся."}
              </p>
            ) : (
              <p>Сохранённые настройки уже совпадают со стандартом.</p>
            )}
            {pendingFields.length > 0 && (
              <p>
                {pendingFields.length === 1
                  ? "Будет отменена несохранённая правка поля «"
                  : "Будут отменены несохранённые правки полей «"}
                {pendingFields.join("», «")}».
              </p>
            )}
          </div>
          {affected.map((g) => (
            <div key={g}>
              <h3>{label(g)}</h3>
              {changes
                .filter((c) => c.g === g)
                .map((c) => (
                  <div key={c.i}>
                    <b>{c.name}</b>
                    <span>{c.old}</span>
                    <ArrowRight size={14} />
                    <strong>{c.value}</strong>
                  </div>
                ))}
            </div>
          ))}
        </div>
        <Group justify="end" mt={20}>
          <Button variant="default" onClick={() => setRestoring(false)}>
            Отмена
          </Button>
          <Button onClick={apply}>Вернуть к стандарту</Button>
        </Group>
      </Modal>
      <Modal
        opened={!!pending}
        onClose={() => ask(null)}
        title="Сбросить несохранённые правки?"
        centered
        radius={20}
      >
        <p>При смене выбора вы потеряете изменения в редакторе.</p>
        <Group justify="end">
          <Button variant="default" onClick={() => ask(null)}>
            Остаться
          </Button>
          <Button
            color="red"
            onClick={() =>
              pending && switchTo(pending.ids, pending.ref, true, pending.multi)
            }
          >
            Сбросить и перейти
          </Button>
        </Group>
      </Modal>
    </div>
  );
}
