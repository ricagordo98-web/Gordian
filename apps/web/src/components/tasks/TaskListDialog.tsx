import { useGT } from "gt-react";
import { CheckIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useState, type KeyboardEvent } from "react";

import { updateClientSettings, useClientSettings } from "~/hooks/useSettings";
import { cn, randomUUID } from "~/lib/utils";
import { useTodoPanelStore } from "../../todoPanelStore";
import { Button } from "../ui/button";
import { Dialog, DialogPopup, DialogTitle } from "../ui/dialog";

export function TaskListDialog() {
  const gt = useGT();
  const open = useTodoPanelStore((state) => state.open);
  const setOpen = useTodoPanelStore((state) => state.setOpen);
  const todos = useClientSettings((settings) => settings.sidebarTodos);
  const [draft, setDraft] = useState("");
  const openCount = todos.filter((todo) => !todo.done).length;
  const doneCount = todos.length - openCount;
  const save = (next: typeof todos) => void updateClientSettings({ sidebarTodos: [...next] });

  const add = () => {
    const text = draft.trim();
    if (text.length === 0) return;
    save([{ id: randomUUID(), text, done: false }, ...todos]);
    setDraft("");
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
    event.preventDefault();
    add();
  };
  const ordered = [...todos.filter((todo) => !todo.done), ...todos.filter((todo) => todo.done)];

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogPopup className="max-w-md">
        <DialogTitle className="sr-only">{gt`Tasks`}</DialogTitle>
        <div className="flex items-center gap-2 border-b pb-3">
          <PlusIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
          <input
            autoFocus
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={gt`Add a task and press Enter`}
            aria-label={gt`Add a task`}
            className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
        </div>
        <ul className="max-h-[min(24rem,55vh)] overflow-y-auto py-2">
          {ordered.length === 0 ? (
            <li className="px-2 py-8 text-center text-sm text-muted-foreground">
              {gt`Nothing to do. Add your first task above.`}
            </li>
          ) : null}
          {ordered.map((todo) => (
            <li
              key={todo.id}
              className="group/task flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-accent/50"
            >
              <button
                type="button"
                role="checkbox"
                aria-checked={todo.done}
                aria-label={todo.text}
                onClick={() =>
                  save(
                    todos.map((item) =>
                      item.id === todo.id ? { ...item, done: !item.done } : item,
                    ),
                  )
                }
                className={cn(
                  "flex size-4.5 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                  todo.done
                    ? "border-transparent bg-primary text-primary-foreground"
                    : "border-muted-foreground/50 hover:border-foreground",
                )}
              >
                {todo.done ? <CheckIcon aria-hidden className="size-3" /> : null}
              </button>
              <span
                className={cn(
                  "min-w-0 flex-1 text-sm break-words",
                  todo.done && "text-muted-foreground line-through",
                )}
              >
                {todo.text}
              </span>
              <button
                type="button"
                aria-label={gt`Delete task`}
                onClick={() => save(todos.filter((item) => item.id !== todo.id))}
                className="inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground opacity-0 transition-opacity outline-none hover:text-foreground focus-visible:opacity-100 group-hover/task:opacity-100"
              >
                <Trash2Icon aria-hidden className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
        <div className="flex items-center justify-between border-t pt-3 text-xs text-muted-foreground">
          <span className="tabular-nums">{gt`${{ open: String(openCount) }} open`}</span>
          {doneCount > 0 ? (
            <Button
              variant="ghost"
              size="xs"
              onClick={() => save(todos.filter((todo) => !todo.done))}
            >
              {gt`Clear done`}
            </Button>
          ) : null}
        </div>
      </DialogPopup>
    </Dialog>
  );
}
