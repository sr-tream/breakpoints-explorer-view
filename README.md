# Breakpoints Explorer View

Show all active breakpoints in a focused tree view that only appears when breakpoints exist. The view lives in the Explorer by default so you can monitor breakpoints without switching sidebars, and each entry stays as compact as the built-in Breakpoints list.

> ⚠️ **Heads up:** this extension is vibecoded, experimental, and not production-ready. Its main goal is to auto-hide a playful breakpoints view inside the Explorer for quick tinkering sessions.

## ✨ Features

- **Auto-visibility** – the "Active Breakpoints" view appears only when at least one breakpoint exists (driven by the `debugBreakpointsExist` context).
- **Explorer integration** – lives under the Explorer container so you can keep the Debug sidebar closed.
- **Compact rows + checkboxes** – every breakpoint displays on a single line with file/folder/line info, a native checkbox to enable/disable it instantly, and inline edit/remove buttons.
- **Type-aware icons** – source and function breakpoints get unique glyphs (and disabled variants) so you can spot each type at a glance.
- **State badges** – conditional (C), hit-count (H), and log message (M) badges mirror the original Breakpoints view so you can identify special breakpoints immediately.
- **Quick navigation** – click any breakpoint to jump straight to its source location.
- **Inline actions** – toggle enabled/disabled or remove a breakpoint directly from the tree item's context menu.
- **One-click function breakpoints** – use the toolbar's + button to create function breakpoints without opening the Debug sidebar.
- **Bulk cleanup** – use the toolbar's trash button to remove every breakpoint at once (with a confirmation prompt).
- **Live updates** – the tree refreshes automatically whenever the breakpoint set changes.

## 🧭 Commands

| Command | Description |
| --- | --- |
| `breakpointsView.refresh` | Manually refresh the tree (helpful after bulk edits).
| `breakpointsView.toggleBreakpoint` | Enable/disable the selected breakpoint.
| `breakpointsView.removeBreakpoint` | Remove the selected breakpoint.
| `breakpointsView.addFunctionBreakpoint` | Prompt for and add a new function breakpoint.
| `breakpointsView.removeAllBreakpoints` | Remove every breakpoint currently listed.

Each command is also available from the view's toolbar or a breakpoint item's context menu.

## 🚀 Getting Started

1. Install the extension and open a workspace.
2. Set one or more breakpoints in your source files.
3. Open the **Explorer** sidebar. The **Active Breakpoints** view will appear automatically and list all breakpoints in a compact, single-level list.
4. Click a breakpoint entry to navigate to its location, toggle the checkbox to enable/disable it, use the pencil button to edit its condition/hit/log settings, or the ✕ button to remove it.

The view hides itself again once all breakpoints are cleared.

## 🧪 Development

- `npm install`
- `npm run watch` to compile in the background
- Press `F5` to launch the extension host for manual testing
- `npm test` runs the VS Code integration tests

## 📄 License

MIT
