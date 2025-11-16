import * as vscode from 'vscode';
import { BreakpointIconPaths, BreakpointItem, BreakpointTreeItem, getBreakpointUri } from './breakpointItem';

export class BreakpointsProvider implements vscode.TreeDataProvider<BreakpointTreeItem> {
    private readonly _onDidChangeTreeData = new vscode.EventEmitter<BreakpointTreeItem | undefined | null | void>();
    readonly onDidChangeTreeData = this._onDidChangeTreeData.event;

    constructor(private readonly iconPaths: BreakpointIconPaths) { }

    refresh(element?: BreakpointTreeItem): void {
        this._onDidChangeTreeData.fire(element);
    }

    getTreeItem(element: BreakpointTreeItem): vscode.TreeItem {
        return element;
    }

    getChildren(element?: BreakpointTreeItem): BreakpointTreeItem[] {
        if (element) {
            return [];
        }

        return [...vscode.debug.breakpoints]
            .sort(compareBreakpoints)
            .map((breakpoint) => new BreakpointItem(breakpoint, this.iconPaths));
    }
}


function compareBreakpoints(a: vscode.Breakpoint, b: vscode.Breakpoint): number {
    const uriA = getBreakpointUri(a);
    const uriB = getBreakpointUri(b);

    if (uriA && uriB) {
        const pathDelta = compareRelativePaths(uriA, uriB);
        if (pathDelta !== 0) {
            return pathDelta;
        }
        return compareLocations(a as vscode.SourceBreakpoint, b as vscode.SourceBreakpoint);
    }

    if (uriA) {
        return -1;
    }
    if (uriB) {
        return 1;
    }

    const labelA = a instanceof vscode.FunctionBreakpoint ? a.functionName : 'Breakpoint';
    const labelB = b instanceof vscode.FunctionBreakpoint ? b.functionName : 'Breakpoint';
    return labelA.localeCompare(labelB);
}

function compareRelativePaths(a: vscode.Uri, b: vscode.Uri): number {
    const relativeA = vscode.workspace.asRelativePath(a, false) || a.fsPath;
    const relativeB = vscode.workspace.asRelativePath(b, false) || b.fsPath;
    return relativeA.localeCompare(relativeB);
}

function compareLocations(a: vscode.SourceBreakpoint, b: vscode.SourceBreakpoint): number {
    const lineDelta = a.location.range.start.line - b.location.range.start.line;
    if (lineDelta !== 0) {
        return lineDelta;
    }
    return a.location.range.start.character - b.location.range.start.character;
}
