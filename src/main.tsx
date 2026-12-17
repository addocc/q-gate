import { NoticeProvider, useNotify } from "./Notices";
import { GateNames, readSettings } from "./settings";
import { createRoot } from "react-dom/client";
import { useEffect, useState } from "react";
import {
  ActionIcon,
  Button,
  Group,
  MantineProvider,
  Menu,
  Modal,
  Paper,
  Select,
  MultiSelect,
  type SelectProps,
  createTheme,
} from "@mantine/core";
import { Logs } from "./Logs";
import { Config } from "./Config";
import {
  ArrowLeft,
  X,
  Settings,
  Check,
  ChevronDown,
  Files,
  SlidersHorizontal,
  FileText,
} from "lucide-react";
import "@mantine/core/styles.css";
import "@fontsource-variable/inter";
import "./styles.css";
import "./workspace.css";
import {
  GateCard,
  initialStates,
  passengerName,
  type Action,
} from "./GateCard";
import { Report } from "./Report";

const selectDefaults = {
  rightSection: <ChevronDown size={16} color="#adb5bd" />,
  rightSectionPointerEvents: "none",
  comboboxProps: { offset: 4, shadow: "xs", radius: 12 },
  renderOption: ({ option, checked }) => (
    <>
      {checked && (
        <Check size={13} strokeWidth={2.7} color="#647087" aria-hidden />
      )}
      <span>{option.label}</span>
    </>
  ),
} satisfies SelectProps;

const theme = createTheme({
  fontFamily: '"Inter Variable", sans-serif',
  components: {
    Select: Select.extend({ defaultProps: selectDefaults }),
    MultiSelect: MultiSelect.extend({ defaultProps: selectDefaults }),
    Button: Button.extend({
      defaultProps: { color: "#0081ff", radius: 12, fw: 500, fz: 12 },
    }),
  },
});
const services = [
  "Сканер паспорта",
  "Камера",
  "Инфракрасная камера",
  "Сканер отпечатков",
  "Микроконтроллеры",
  "Сенсоры",
  "Сервис Беркут",
];
function Services() {
  return services.map((name, i) => {
    const code = i < 4 ? 0 : i === 4 ? 1 : 2;
    return (
      <Group key={name} className="service" justify="space-between">
        <Group gap={10}>
          {" "}
          <img
            alt=""
            src={
              [
                "/123c1ec66afd3bf4.svg",
                "/2ef15191a8238394.svg",
                "/f5ab6d3d1c15f34a.svg",
              ][code]
            }
          />
          {name}
        </Group>
        <Group
          bg={["#e0f6e9", "#ffeaea", "#e6ebf4"][code]}
          c={["#00ba62", "#ff2a28", "#96a2b5"][code]}
          px={8}
          h={16}
          style={{ borderRadius: 12 }}
          fz={10}
          fw={600}
        >
          {["Работает", "Не работает", "Не проверялся"][code]}
        </Group>
      </Group>
    );
  });
}
const routes = [
  ["logs", "Логи", Files],
  ["config", "Конфигурации", SlidersHorizontal],
] as const;
function getRoute() {
  if (location.hash === "#analysis") return "analysis" as const;
  return routes.find(([id]) => location.hash === "#" + id)?.[0] || "monitor";
}
function App() {
  const notify = useNotify();
  const [settings, save] = useState(readSettings);
  const [route, setRoute] = useState(getRoute);
  useEffect(() => {
    const navigate = () => {
      setRoute(getRoute());
      setDialog(null);
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, []);
  const [gates, setGates] = useState(initialStates);
  const [dialog, setDialog] = useState<{
    kind: Action | "report";
    index: number;
  } | null>(null);
  const close = () => setDialog(null);
  const ready = (index: number, disable = false) =>
    setGates((old) =>
      old.map((state, i) =>
        i === index ? (disable ? "off" : "ready") : state,
      ),
    );
  const report = dialog?.kind === "report";
  const restart = dialog?.kind === "restart";
  return (
    <GateNames.Provider value={settings.map((row) => row[0])}>
      <main className={route === "monitor" ? "station" : "workspace"}>
        <Paper component="header" radius={24}>
          <a
            href="#monitor"
            className="brand"
            aria-label="Q-Gate Monitoring Station"
          >
            <img src="/a3081f2630e8e02c.svg" alt="" />
            <span>
              Q-Gate<span className="brand-long"> Monitoring Station</span>
            </span>
          </a>
          <div className="station-tools">
            {route !== "monitor" && (
              <a
                className="back-link"
                href="#monitor"
                aria-label="К мониторингу"
              >
                <ArrowLeft size={18} />
                <span>К мониторингу</span>
              </a>
            )}
            <Button
              h={48}
              px={24}
              fw={400}
              fz={16}
              leftSection={<FileText size={20} strokeWidth={1.5} />}
              onClick={() => setDialog({ kind: "report", index: 0 })}
            >
              Отчет
            </Button>
            <Menu
              position="bottom-end"
              offset={8}
              width={226}
              radius={16}
              shadow="md"
              withinPortal
            >
              <Menu.Target>
                <ActionIcon
                  className="tools-button"
                  size={48}
                  radius={12}
                  variant="default"
                  aria-label="Служебное меню"
                  title="Логи и конфигурации"
                >
                  <Settings strokeWidth={1.7} size={23} />
                </ActionIcon>
              </Menu.Target>
              <Menu.Dropdown className="station-menu">
                {routes.map(([id, label, Icon]) => (
                  <Menu.Item
                    key={id}
                    component="a"
                    href={"#" + id}
                    leftSection={<Icon size={19} strokeWidth={1.7} />}
                    aria-current={
                      route === id || (route === "analysis" && id === "logs")
                        ? "page"
                        : undefined
                    }
                    rightSection={
                      route === id ||
                      (route === "analysis" && id === "logs") ? (
                        <Check size={17} />
                      ) : null
                    }
                  >
                    {label}
                  </Menu.Item>
                ))}
              </Menu.Dropdown>
            </Menu>
          </div>
        </Paper>
        <div hidden={route !== "logs" && route !== "analysis"}>
          <Logs analysis={route === "analysis"} />
        </div>
        <div hidden={route !== "config"}>
          <Config data={settings} save={save} />
        </div>
        <div hidden={route !== "monitor"}>
          <section className="gate-grid">
            {gates.map((state, index) => (
              <GateCard
                key={index}
                id={index + 1}
                state={state}
                toggle={() => ready(index, state !== "off")}
                show={(kind) => setDialog({ kind, index })}
              />
            ))}
          </section>
        </div>
        <Modal
          opened={!!dialog}
          onClose={close}
          radius={24}
          centered
          size={report ? 1250 : 395}
          withCloseButton={false}
          yOffset={16}
          xOffset={12}
          classNames={{ body: dialog?.kind || "" }}
          aria-label={report ? "Конструктор отчетов" : "Гейт"}
        >
          {dialog && (
            <>
              <Group
                justify="space-between"
                align="start"
                mb={report ? 24 : dialog.kind === "services" ? 8 : 16}
              >
                <div>
                  {report ? (
                    <>
                      Конструктор отчетов{" "}
                      <span className="count">150 записей</span>
                    </>
                  ) : (
                    settings[dialog.index + 1][0]
                  )}
                  {!report && (
                    <div className="status">
                      {dialog.kind === "services"
                        ? "Статус сервисов"
                        : restart
                          ? "Перезагрузка гейта"
                          : "Открытие ворот"}
                    </div>
                  )}
                </div>
                <ActionIcon
                  aria-label="Закрыть"
                  bg="#e6ebf4"
                  radius={8}
                  size={24}
                  onClick={close}
                >
                  <X size={14} color="#647087" />
                </ActionIcon>
              </Group>
              {report ? (
                <Report />
              ) : dialog.kind === "services" ? (
                <Services />
              ) : (
                <>
                  <p>
                    Вы действительно хотите{" "}
                    {restart ? "перезагрузить гейт" : "открыть выходные ворота"}
                    ?
                  </p>
                  <Group justify="end" gap={4}>
                    <Button variant="white" onClick={close}>
                      Отмена
                    </Button>
                    <Button
                      onClick={() => {
                        const name = settings[dialog.index + 1][0];
                        const passenger = passengerName(gates[dialog.index]);
                        ready(dialog.index);
                        notify(
                          restart ? "Гейт перезагружен" : "Ворота открыты",
                          !restart && passenger
                            ? name + " - " + passenger
                            : name,
                        );
                        close();
                      }}
                    >
                      {restart ? "Перезагрузить" : "Открыть"}
                    </Button>
                  </Group>
                </>
              )}
            </>
          )}
        </Modal>
      </main>
    </GateNames.Provider>
  );
}
createRoot(document.getElementById("root")!).render(
  <MantineProvider theme={theme}>
    <NoticeProvider>
      <App />
    </NoticeProvider>
  </MantineProvider>,
);
