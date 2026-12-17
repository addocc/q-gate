import { Group, Pagination, Table } from "@mantine/core";
import { ChevronLeft, ChevronRight, Ellipsis } from "lucide-react";
import type { ReactNode } from "react";

export const pageSize = 20;
type Props = {
  children: ReactNode;
  empty: ReactNode;
  count: number;
  page: number;
  onChange: (page: number) => void;
  kind: "logs" | "report" | "analysis";
};
export function ResultsTable({
  children,
  empty,
  count,
  page,
  onChange,
  kind,
}: Props) {
  const logs = kind === "logs";
  return (
    <div className={"results results-" + kind}>
      <Table.ScrollContainer
        scrollAreaProps={logs ? { offsetScrollbars: "x" } : undefined}
        minWidth={logs ? 0 : kind === "analysis" ? 880 : 485}
        maxHeight={
          logs
            ? "clamp(300px, calc(100dvh - 520px), 840px)"
            : "clamp(180px, calc(100dvh - 280px), 800px)"
        }
      >
        <Table stickyHeader fz={14} verticalSpacing={0}>
          {children}
        </Table>
        {!count && empty}
      </Table.ScrollContainer>
      {!!count && (
        <Group justify="space-between" mt={24} fz={14} c="#96a2b5">
          Показано{" "}
          {Math.min(pageSize, Math.max(0, count - (page - 1) * pageSize))} из{" "}
          {count}
          {count > pageSize && (
            <Pagination
              size="md"
              siblings={1}
              value={page}
              onChange={onChange}
              total={Math.ceil(count / pageSize)}
              previousIcon={() => <ChevronLeft size={18} />}
              nextIcon={() => <ChevronRight size={18} />}
              dotsIcon={() => <Ellipsis size={18} />}
            />
          )}
        </Group>
      )}
    </div>
  );
}
