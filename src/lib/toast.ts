export interface Toast {
  id: number;
  message: string;
}

let toasts: Toast[] = [];
let nextId = 1;
const listeners = new Set<() => void>();

const emit = (next: Toast[]) => {
  toasts = next;
  listeners.forEach((listener) => listener());
};

export const dismissToast = (id: number) => emit(toasts.filter((t) => t.id !== id));

export function showToast(message: string) {
  const id = nextId++;
  emit([...toasts, { id, message }]);
  setTimeout(() => dismissToast(id), 3000);
}

export const getToasts = () => toasts;

export function subscribeToasts(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
