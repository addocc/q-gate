import { useGateName } from "./settings";
import { Activity, ArrowRight, RotateCw } from "lucide-react";
import { ActionIcon, Button, Group, Paper, Switch } from "@mantine/core";

export type State = "pass" | "reject" | "ready" | "off";
export type Action = "services" | "open" | "restart";
export const initialStates: State[] = [
  "pass",
  "reject",
  "ready",
  "off",
  "ready",
  "ready",
  "ready",
  "ready",
  "off",
];
const status = {
  pass: "Проход",
  reject: "Отказ",
  ready: "Готов",
  off: "Выключен",
};
const names = {
  pass: "ABRAMENKOV SERGEI",
  reject: "KIM ALEXANDRA",
  ready: "Нет человека у гейта",
  off: "Гейт выключен",
};
export function passengerName(state: State) {
  if (state !== "pass" && state !== "reject") return "";
  return names[state]
    .toLowerCase()
    .replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}
const photos = {
  pass: ["/879fb957fba17bb2.png", "/375b8edc49a15a2d.png"],
  reject: ["/7a7ace7f79ecb3d3.png", "/ff82ef848c02800f.png"],
};
type Props = {
  id: number;
  state: State;
  toggle: () => void;
  show: (action: Action) => void;
};

export function GateCard({ id, state, toggle, show }: Props) {
  const name = useGateName()(id);
  const off = state === "off";
  const pair = state === "pass" || state === "reject" ? photos[state] : null;
  return (
    <Paper component="article" className={"gate " + state} radius={24} p={16}>
      <Group justify="space-between" h={31}>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div className="gate-label" title={name}>
            {name}
          </div>
          <div className="status">{status[state]}</div>
        </div>
        <Group gap={8}>
          <ActionIcon
            aria-label={"Статус сервисов гейта " + id}
            size={24}
            radius={8}
            bg="#e6ebf4"
            onClick={() => show("services")}
          >
            <Activity size={14} color="#647087" />
          </ActionIcon>
          <Switch aria-label={name} checked={!off} onChange={toggle} />
        </Group>
      </Group>
      <div className="photos">
        {["Камера", "Документ"].map((label, i) => (
          <div key={label}>
            {pair && <img src={pair[i]} alt={label + " — " + names[state]} />}
            <span>{label}</span>
          </div>
        ))}
      </div>
      <div className="name">{names[state]}</div>
      <div className="checks">
        {["Док", "Лицо", "Дакт", "Огр", "Виза"].map((label) => (
          <div key={label}>{label}</div>
        ))}
      </div>
      <div className="actions">
        {pair && (
          <div className="message">
            <img
              alt=""
              src={
                state === "pass"
                  ? "/123c1ec66afd3bf4.svg"
                  : "/2ef15191a8238394.svg"
              }
            />
            {state === "pass"
              ? "Проход разрешен"
              : "Биометрия лица - несовпадение с документом"}
          </div>
        )}
        {state === "reject" && (
          <Button
            rightSection={<ArrowRight size={16} />}
            onClick={() => show("open")}
          >
            Открыть ворота
          </Button>
        )}
        {off && (
          <Button
            bg="#e6ebf4"
            c="#647087"
            leftSection={<RotateCw size={16} />}
            onClick={() => show("restart")}
          >
            Перезагрузить гейт
          </Button>
        )}
      </div>
    </Paper>
  );
}
