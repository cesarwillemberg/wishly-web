/*
 * Whether the list sidebar is collapsed on wide screens. The choice lives in localStorage and is
 * mirrored on `<html data-sidebar="collapsed">` before the first paint (see SIDEBAR_BOOT_SCRIPT in
 * app/layout.tsx), and CSS in globals.css hides the sidebar from that attribute, so a reload never
 * shows the sidebar open for a moment.
 */

export const SIDEBAR_KEY = "wishly_sidebar_collapsed";

export const SIDEBAR_BOOT_SCRIPT = `(function(){try{if(localStorage.getItem("${SIDEBAR_KEY}")==="1")document.documentElement.dataset.sidebar="collapsed";}catch(e){}})();`;

export function setSidebarCollapsed(collapsed: boolean) {
  const root = document.documentElement;
  if (collapsed) root.dataset.sidebar = "collapsed";
  else delete root.dataset.sidebar;
  try {
    localStorage.setItem(SIDEBAR_KEY, collapsed ? "1" : "0");
  } catch {
    // Storage may be blocked; the choice then lasts only for this page.
  }
}
