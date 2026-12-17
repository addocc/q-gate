import { useGateName } from "./settings";
import {
  ActionIcon,
  Group,
  Select,
  MultiSelect,
  TextInput,
  Tooltip,
} from "@mantine/core";
import { CalendarRange, Eraser, Search, X } from "lucide-react";
import { useRef, type ReactNode } from "react";
import { gates } from "./logData";

type Props = {
  from: string;
  to: string;
  onFrom: (value: string) => void;
  onTo: (value: string) => void;
  ids: string[];
  onIds: (ids: string[]) => void;
  multiple?: boolean;
  category: string;
  options: string[];
  value: string;
  onCategory: (value: string) => void;
  query: string;
  placeholder: string;
  onQuery: (value: string) => void;
  reset: () => void;
  children?: ReactNode;
};
export function FilterBar({
  from,
  to,
  onFrom,
  onTo,
  ids,
  onIds,
  multiple,
  category,
  options,
  value,
  onCategory,
  query,
  placeholder,
  onQuery,
  reset,
  children,
}: Props) {
  const gateName = useGateName();
  const calendar = <CalendarRange size={16} />;
  return (
    <>
      <Group className="filters" align="end" gap={8} mb={24}>
        <TextInput
          label="Период"
          aria-label="С"
          type="date"
          value={from}
          onChange={(e) => onFrom(e.target.value)}
          rightSection={calendar}
        />
        <TextInput
          aria-label="По"
          type="date"
          value={to}
          onChange={(e) => onTo(e.target.value)}
          rightSection={calendar}
        />
        {multiple ? (
          <MultiSelect
            label="Гейты"
            w={220}
            placeholder={ids.length ? "" : "Все гейты"}
            data={gates.map((id) => ({
              label: gateName(id),
              value: String(id),
            }))}
            value={ids}
            onChange={onIds}
          />
        ) : (
          <Select
            label="Гейт"
            w={150}
            placeholder="Выберите"
            data={gates.map((id) => ({
              value: String(id),
              label: gateName(id),
            }))}
            value={ids[0] || null}
            onChange={(v) => onIds(v ? [v] : [])}
          />
        )}
        <Select
          label={category}
          w={multiple ? 185 : 150}
          data={options}
          value={value}
          onChange={(v) => onCategory(v || options[0])}
        />
        <SearchField
          query={query}
          onQuery={onQuery}
          placeholder={placeholder}
        />
        <Tooltip label="Сбросить фильтры">
          <ActionIcon
            size={44}
            radius={12}
            bg="#f1f3f5"
            variant="default"
            aria-label="Сбросить фильтры"
            onClick={reset}
          >
            <Eraser size={17} color="#647087" />
          </ActionIcon>
        </Tooltip>
        {children}
      </Group>
      {from && to && from > to && (
        <p role="alert">Дата начала позже даты окончания</p>
      )}
    </>
  );
}

export function SearchField({
  query,
  onQuery,
  placeholder,
}: Pick<Props, "query" | "onQuery" | "placeholder">) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <TextInput
      className="search-field"
      label="Поиск"
      ref={input}
      placeholder={placeholder}
      flex="1 1 220px"
      value={query}
      onChange={(e) => onQuery(e.target.value)}
      rightSection={
        query ? (
          <ActionIcon
            className="clear-search"
            variant="transparent"
            aria-label="Очистить поиск"
            onClick={() => {
              onQuery("");
              input.current?.focus();
            }}
          >
            <X size={16} />
          </ActionIcon>
        ) : (
          <Search size={16} />
        )
      }
    />
  );
}
