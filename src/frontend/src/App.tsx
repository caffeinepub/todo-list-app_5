import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Toaster } from "@/components/ui/sonner";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Circle,
  ListTodo,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useRef, useState } from "react";
import { toast } from "sonner";
import type { Todo } from "./backend.d.ts";
import { useActor } from "./hooks/useActor";

type Filter = "all" | "active" | "completed";

const filterLabels: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "completed", label: "Done" },
];

const emptyMessages: Record<Filter, { title: string; sub: string }> = {
  all: {
    title: "Nothing here yet",
    sub: "Add your first task above to get started.",
  },
  active: {
    title: "All caught up!",
    sub: "No active tasks remaining. Nice work.",
  },
  completed: {
    title: "No completed tasks",
    sub: "Finish something and it'll show up here.",
  },
};

function SkeletonRow() {
  return (
    <div className="flex items-center gap-4 px-5 py-4 border-b border-border last:border-0">
      <div className="w-5 h-5 rounded-full bg-muted animate-pulse flex-shrink-0" />
      <div
        className="h-4 rounded bg-muted animate-pulse"
        style={{ width: `${55 + Math.floor(Math.random() * 30)}%` }}
      />
    </div>
  );
}

export default function App() {
  const queryClient = useQueryClient();
  const { actor, isFetching: isActorFetching } = useActor();
  const inputRef = useRef<HTMLInputElement>(null);
  const [inputValue, setInputValue] = useState("");
  const [activeFilter, setActiveFilter] = useState<Filter>("all");
  const [optimisticToggles, setOptimisticToggles] = useState<
    Record<string, boolean>
  >({});

  // ── Fetch todos ──────────────────────────────────────────────────────────────
  const {
    data: todos = [],
    isLoading,
    isError,
  } = useQuery<Todo[]>({
    queryKey: ["todos"],
    queryFn: async () => {
      if (!actor) return [];
      return actor.getTodos();
    },
    enabled: !!actor && !isActorFetching,
  });

  // ── Add todo ─────────────────────────────────────────────────────────────────
  const addMutation = useMutation({
    mutationFn: async (text: string) => {
      if (!actor) throw new Error("No actor");
      return actor.addTodo(text);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["todos"] });
    },
    onError: () => {
      toast.error("Failed to add task");
    },
  });

  // ── Delete todo ───────────────────────────────────────────────────────────────
  const deleteMutation = useMutation({
    mutationFn: async (id: bigint) => {
      if (!actor) throw new Error("No actor");
      return actor.deleteTodo(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["todos"] });
    },
    onError: () => {
      toast.error("Failed to delete task");
    },
  });

  // ── Toggle todo ───────────────────────────────────────────────────────────────
  const toggleMutation = useMutation({
    mutationFn: async (id: bigint) => {
      if (!actor) throw new Error("No actor");
      return actor.toggleCompleted(id);
    },
    onMutate: async (id: bigint) => {
      const key = id.toString();
      const todo = todos.find((t) => t.id === id);
      if (todo) {
        setOptimisticToggles((prev) => ({ ...prev, [key]: !todo.completed }));
      }
    },
    onSettled: (_data, _err, id: bigint) => {
      const key = id.toString();
      setOptimisticToggles((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      queryClient.invalidateQueries({ queryKey: ["todos"] });
    },
    onError: () => {
      toast.error("Failed to update task");
    },
  });

  // ── Handle add ────────────────────────────────────────────────────────────────
  const handleAdd = useCallback(() => {
    const text = inputValue.trim();
    if (!text) return;
    setInputValue("");
    addMutation.mutate(text);
  }, [inputValue, addMutation]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Enter") handleAdd();
    },
    [handleAdd],
  );

  // ── Handle clear completed ────────────────────────────────────────────────────
  const handleClearCompleted = useCallback(async () => {
    if (!actor) return;
    const completedTodos = todos.filter((t) => {
      const key = t.id.toString();
      return optimisticToggles[key] !== undefined
        ? optimisticToggles[key]
        : t.completed;
    });
    await Promise.all(completedTodos.map((t) => actor.deleteTodo(t.id)));
    queryClient.invalidateQueries({ queryKey: ["todos"] });
  }, [actor, todos, optimisticToggles, queryClient]);

  // ── Filtering ─────────────────────────────────────────────────────────────────
  const filteredTodos = todos.filter((todo) => {
    const effectiveCompleted =
      optimisticToggles[todo.id.toString()] !== undefined
        ? optimisticToggles[todo.id.toString()]
        : todo.completed;

    if (activeFilter === "active") return !effectiveCompleted;
    if (activeFilter === "completed") return effectiveCompleted;
    return true;
  });

  const activeCount = todos.filter((t) => {
    const key = t.id.toString();
    const effective =
      optimisticToggles[key] !== undefined
        ? optimisticToggles[key]
        : t.completed;
    return !effective;
  }).length;

  const hasCompleted = todos.some((t) => {
    const key = t.id.toString();
    return optimisticToggles[key] !== undefined
      ? optimisticToggles[key]
      : t.completed;
  });

  const currentYear = new Date().getFullYear();
  const hostname = encodeURIComponent(window.location.hostname);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Toaster
        position="bottom-right"
        theme="dark"
        toastOptions={{ className: "font-body" }}
      />

      {/* ── Header ────────────────────────────────────────────────────────────── */}
      <header className="pt-12 pb-6 px-4">
        <div className="max-w-lg mx-auto">
          <motion.div
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="flex items-center gap-3 mb-1"
          >
            <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-primary/10 border border-primary/20">
              <ListTodo className="w-5 h-5 text-done" />
            </div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-foreground">
              Today's Tasks
            </h1>
          </motion.div>
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.1, duration: 0.4 }}
            className="text-muted-foreground text-sm ml-12 font-body"
          >
            {isLoading
              ? "Loading tasks…"
              : activeCount === 0 && todos.length > 0
                ? "All done for today!"
                : activeCount === 0
                  ? "No tasks yet"
                  : `${activeCount} task${activeCount !== 1 ? "s" : ""} remaining`}
          </motion.p>
        </div>
      </header>

      {/* ── Main ──────────────────────────────────────────────────────────────── */}
      <main className="flex-1 px-4 pb-8">
        <div className="max-w-lg mx-auto space-y-4">
          {/* ── Input Row ─────────────────────────────────────────────────────── */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              delay: 0.15,
              duration: 0.4,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="flex gap-2"
          >
            <Input
              ref={inputRef}
              data-ocid="todo.input"
              className="flex-1 bg-card border-border text-foreground placeholder:text-muted-foreground focus-visible:ring-primary/50 focus-visible:border-primary/60 font-body h-11 text-sm"
              placeholder="What needs to be done?"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={addMutation.isPending}
              autoFocus
            />
            <Button
              data-ocid="todo.add_button"
              onClick={handleAdd}
              disabled={!inputValue.trim() || addMutation.isPending}
              className="h-11 px-4 bg-primary text-primary-foreground hover:bg-primary/90 font-body font-semibold transition-all"
            >
              {addMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Plus className="w-4 h-4" />
              )}
              <span className="ml-1.5 hidden sm:inline">Add</span>
            </Button>
          </motion.div>

          {/* ── Card ──────────────────────────────────────────────────────────── */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              delay: 0.22,
              duration: 0.45,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="bg-card rounded-xl border border-border overflow-hidden"
          >
            {/* ── Filter Tabs ───────────────────────────────────────────────── */}
            <div className="flex border-b border-border">
              {filterLabels.map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  data-ocid="todo.filter.tab"
                  onClick={() => setActiveFilter(value)}
                  className={[
                    "flex-1 py-3 text-xs font-semibold tracking-wide uppercase font-body transition-all relative",
                    activeFilter === value
                      ? "text-done"
                      : "text-muted-foreground hover:text-foreground/80",
                  ].join(" ")}
                >
                  {label}
                  {activeFilter === value && (
                    <motion.div
                      layoutId="activeFilterBar"
                      className="absolute bottom-0 left-0 right-0 h-0.5 bg-done"
                      transition={{
                        type: "spring",
                        stiffness: 500,
                        damping: 35,
                      }}
                    />
                  )}
                </button>
              ))}
            </div>

            {/* ── Todo List ─────────────────────────────────────────────────── */}
            <div className="min-h-[200px]">
              {isLoading || isActorFetching ? (
                <div
                  data-ocid="todo.loading_state"
                  className="divide-y divide-border"
                >
                  <SkeletonRow />
                  <SkeletonRow />
                  <SkeletonRow />
                </div>
              ) : isError ? (
                <div
                  data-ocid="todo.error_state"
                  className="flex flex-col items-center justify-center py-16 px-6 text-center"
                >
                  <p className="text-destructive font-semibold font-body text-sm">
                    Failed to load tasks
                  </p>
                  <p className="text-muted-foreground text-xs mt-1 font-body">
                    Please try refreshing the page.
                  </p>
                </div>
              ) : filteredTodos.length === 0 ? (
                <div
                  data-ocid="todo.empty_state"
                  className="flex flex-col items-center justify-center py-16 px-6 text-center"
                >
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={activeFilter}
                      initial={{ opacity: 0, scale: 0.96 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.96 }}
                      transition={{ duration: 0.2 }}
                      className="space-y-1"
                    >
                      <p className="text-foreground/70 font-display font-semibold text-base">
                        {emptyMessages[activeFilter].title}
                      </p>
                      <p className="text-muted-foreground text-xs font-body">
                        {emptyMessages[activeFilter].sub}
                      </p>
                    </motion.div>
                  </AnimatePresence>
                </div>
              ) : (
                <ul className="divide-y divide-border">
                  <AnimatePresence initial={false}>
                    {filteredTodos.map((todo, index) => {
                      const key = todo.id.toString();
                      const effectiveCompleted =
                        optimisticToggles[key] !== undefined
                          ? optimisticToggles[key]
                          : todo.completed;
                      const isDeleting =
                        deleteMutation.variables === todo.id &&
                        deleteMutation.isPending;

                      return (
                        <motion.li
                          key={key}
                          data-ocid={`todo.item.${index + 1}`}
                          layout
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: isDeleting ? 0.4 : 1, x: 0 }}
                          exit={{ opacity: 0, x: 20, height: 0 }}
                          transition={{
                            layout: {
                              type: "spring",
                              stiffness: 400,
                              damping: 35,
                            },
                            opacity: { duration: 0.2 },
                            x: { duration: 0.2, ease: "easeOut" },
                          }}
                          className={[
                            "flex items-center gap-4 px-5 py-4 group transition-colors",
                            effectiveCompleted
                              ? "bg-done/5"
                              : "hover:bg-accent/40",
                          ].join(" ")}
                        >
                          {/* Checkbox */}
                          <button
                            type="button"
                            data-ocid={`todo.checkbox.${index + 1}`}
                            onClick={() => toggleMutation.mutate(todo.id)}
                            disabled={toggleMutation.isPending || isDeleting}
                            className="flex-shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-full transition-transform active:scale-90"
                            aria-label={
                              effectiveCompleted
                                ? "Mark incomplete"
                                : "Mark complete"
                            }
                          >
                            {effectiveCompleted ? (
                              <CheckCircle2 className="w-5 h-5 text-done" />
                            ) : (
                              <Circle className="w-5 h-5 text-muted-foreground group-hover:text-foreground/60 transition-colors" />
                            )}
                          </button>

                          {/* Text */}
                          <span
                            className={[
                              "flex-1 text-sm font-body strike-through-animate leading-snug select-none",
                              effectiveCompleted
                                ? "text-muted-foreground done"
                                : "text-foreground",
                            ].join(" ")}
                          >
                            {todo.text}
                          </span>

                          {/* Delete */}
                          <button
                            type="button"
                            data-ocid={`todo.delete_button.${index + 1}`}
                            onClick={() => deleteMutation.mutate(todo.id)}
                            disabled={isDeleting}
                            className="flex-shrink-0 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 p-1.5 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            aria-label="Delete task"
                          >
                            {isDeleting ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </motion.li>
                      );
                    })}
                  </AnimatePresence>
                </ul>
              )}
            </div>

            {/* ── Card Footer ───────────────────────────────────────────────── */}
            {!isLoading && !isActorFetching && todos.length > 0 && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex items-center justify-between px-5 py-3 border-t border-border"
              >
                <span className="text-xs text-muted-foreground font-body">
                  {activeCount === 0
                    ? "All tasks completed"
                    : `${activeCount} item${activeCount !== 1 ? "s" : ""} left`}
                </span>
                {hasCompleted && (
                  <button
                    type="button"
                    onClick={handleClearCompleted}
                    className="text-xs text-muted-foreground hover:text-foreground font-body transition-colors"
                  >
                    Clear completed
                  </button>
                )}
              </motion.div>
            )}
          </motion.div>

          {/* ── Quick Start Tips ──────────────────────────────────────────────── */}
          {!isLoading &&
            !isActorFetching &&
            todos.length === 0 &&
            activeFilter === "all" && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.4 }}
                className="text-center"
              >
                <p className="text-xs text-muted-foreground font-body">
                  Try adding:{" "}
                  {["Buy groceries", "Read 30 minutes", "Ship the feature"].map(
                    (suggestion, i) => (
                      <button
                        type="button"
                        key={suggestion}
                        onClick={() => {
                          setInputValue(suggestion);
                          inputRef.current?.focus();
                        }}
                        className="text-done/80 hover:text-done underline underline-offset-2 transition-colors mx-0.5"
                      >
                        {suggestion}
                        {i < 2 ? "," : ""}
                      </button>
                    ),
                  )}
                </p>
              </motion.div>
            )}
        </div>
      </main>

      {/* ── Footer ────────────────────────────────────────────────────────────── */}
      <footer className="py-6 px-4 text-center">
        <p className="text-xs text-muted-foreground font-body">
          &copy; {currentYear}. Built with{" "}
          <span className="text-done" aria-label="love">
            ♥
          </span>{" "}
          using{" "}
          <a
            href={`https://caffeine.ai?utm_source=caffeine-footer&utm_medium=referral&utm_content=${hostname}`}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-foreground transition-colors underline underline-offset-2"
          >
            caffeine.ai
          </a>
        </p>
      </footer>
    </div>
  );
}
