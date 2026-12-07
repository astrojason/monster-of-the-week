/** The one bottom-right container every toast (success and error) renders into. */
export function toastStack(): HTMLElement {
  let stack = document.getElementById("toast-stack");
  if (!stack) {
    stack = document.createElement("div");
    stack.id = "toast-stack";
    stack.className = "fixed bottom-14 right-4 z-[70] flex flex-col items-end gap-2 max-h-[80vh] overflow-y-auto";
    document.body.appendChild(stack);
  }
  return stack;
}
