import {
  ActionIcon,
  FileButton,
  NumberInput,
  Select,
  Switch,
  TextInput,
  Tooltip,
} from "@mantine/core";
import { Ellipsis } from "lucide-react";
import type { FieldKind } from "./settings";

type Props = {
  kind: FieldKind;
  name: string;
  value: string;
  mixed: boolean;
  error?: string;
  onChange: (v: string) => void;
};
export function SettingInput({
  kind,
  name,
  value,
  mixed,
  error,
  onChange,
}: Props) {
  const shared = {
    "aria-label": name,
    placeholder: mixed ? "Без изменений" : name,
    error,
  };
  if (kind === "ssl") {
    if (mixed)
      return (
        <Select
          {...shared}
          data={["Включено", "Выключено"]}
          value={value || null}
          allowDeselect={false}
          onChange={(v) => v && onChange(v)}
        />
      );
    return (
      <Switch
        size="md"
        color="#0081ff"
        aria-label={name}
        checked={value === "Включено"}
        onChange={(e) =>
          onChange(e.currentTarget.checked ? "Включено" : "Выключено")
        }
      />
    );
  }
  if (kind === "port" || kind === "timeout" || kind === "attempts")
    return (
      <NumberInput
        {...shared}
        value={value === "" ? "" : Number(value)}
        allowNegative={false}
        allowDecimal={false}
        min={1}
        max={kind === "port" ? 65535 : undefined}
        clampBehavior="none"
        onChange={(n) => onChange(String(n))}
      />
    );
  const file = kind === "file";
  return (
    <TextInput
      {...shared}
      autoComplete="off"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      rightSection={
        file ? (
          <FileButton onChange={(f) => f && onChange(f.name)}>
            {(props) => (
              <Tooltip label="Используется только имя файла">
                <ActionIcon
                  {...props}
                  variant="subtle"
                  color="gray"
                  aria-label="Выбрать файл сертификата"
                >
                  <Ellipsis size={17} />
                </ActionIcon>
              </Tooltip>
            )}
          </FileButton>
        ) : undefined
      }
    />
  );
}
