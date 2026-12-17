import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { ActionIcon, Paper, Portal } from "@mantine/core";
import { Check, X, AlertCircle } from "lucide-react";
import "./notices.css";

type Notice = { title: string; detail: string; error?: boolean };
type Notify = (title: string, detail: string, error?: boolean) => void;
const NoticeContext = createContext<{
  notify: Notify;
  dismissSuccess: () => void;
} | null>(null);

export function useNoticeActions() {
  const actions = useContext(NoticeContext);
  if (!actions) throw new Error("Missing NoticeProvider");
  return actions;
}

export function useNotify() {
  return useNoticeActions().notify;
}

export function NoticeProvider({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState<Notice | null>(null);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const notify = useCallback<Notify>((title, detail, error) => {
    setNotice({ title, detail, error });
  }, []);
  const close = useCallback(() => {
    setNotice(null);
    setHovered(false);
    setFocused(false);
  }, []);
  useEffect(() => {
    if (!notice || hovered || focused) return;
    const timer = window.setTimeout(close, notice.error ? 8000 : 5000);
    return () => window.clearTimeout(timer);
  }, [notice, hovered, focused, close]);
  function dismissSuccess() {
    if (notice && !notice.error) close();
  }
  return (
    <NoticeContext.Provider value={{ notify, dismissSuccess }}>
      {children}
      <Portal>
        {notice && (
          <Paper
            className="station-notice"
            role={notice.error ? "alert" : "status"}
            aria-atomic="true"
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
          >
            <span className="notice-icon" aria-hidden="true">
              {notice.error ? (
                <AlertCircle size={17} />
              ) : (
                <Check size={16} strokeWidth={2.4} />
              )}
            </span>
            <div className="notice-copy">
              <div>{notice.title}</div>
              <div className="notice-detail">{notice.detail}</div>
            </div>
            <ActionIcon
              variant="subtle"
              color="gray"
              size={28}
              radius={8}
              aria-label="Закрыть уведомление"
              onClick={close}
            >
              <X size={16} />
            </ActionIcon>
          </Paper>
        )}
      </Portal>
    </NoticeContext.Provider>
  );
}
