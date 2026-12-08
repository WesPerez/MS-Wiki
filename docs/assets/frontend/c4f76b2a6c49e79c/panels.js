import { element, button } from "./ui.js";
import { closeItem } from "./entities.js";
function sidePanel(parent, title, build) {
  // Nonmodal by design: the user can still inspect the calculator beside it.
  const panel = element("dialog", undefined, "ms-side-panel");
  panel.hidden = true;
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-modal", "false");
  panel.setAttribute("aria-label", title);
  const header = element("div", undefined, "ms-panel-header");
  const body = element("div", undefined, "ms-panel-body");
  const footer = element("div", undefined, "ms-panel-footer");
  header.append(element("strong", title));
  panel.append(header, body, footer);
  parent.append(panel);
  let trigger;
  const close = () => {
    closeItem();
    if (panel.open) panel.close();
    panel.hidden = true;
    if (trigger?.isConnected) trigger.focus({ preventScroll: true });
  };
  button(header, "关闭 ×", close);
  panel.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close();
    }
  });
  const open = event => {
    closeItem();
    // Choosing an image inside an already open drawer must preserve its opener.
    if (panel.hidden) {
      const current = event?.currentTarget || document.activeElement;
      if (!current?.closest("dialog,.ms-side-panel")) trigger = current;
    }
    document.querySelectorAll(".ms-side-panel").forEach(other => {
      if (other === panel) return;
      if (other.open) other.close();
      other.hidden = true;
    });
    panel.hidden = false;
    if (!panel.open) panel.show();
    panel.querySelector("button")?.focus({ preventScroll: true });
  };
  panel.msOpen = open;
  build(body, close, footer);
  return { open, close, body, panel };
}

export { sidePanel };
