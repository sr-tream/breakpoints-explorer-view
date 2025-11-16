import * as path from 'node:path';
import * as vscode from 'vscode';

export type BreakpointTreeItem = BreakpointItem;

type BreakpointIconThemePaths = {
    light: vscode.Uri;
    dark: vscode.Uri;
};

type BreakpointIconSet = {
    enabled: BreakpointIconThemePaths;
    disabled: BreakpointIconThemePaths;
};

export type BreakpointIconPaths = {
    source: BreakpointIconSet;
    function: BreakpointIconSet;
    generic: BreakpointIconSet;
};

export function createBreakpointIconPaths(extensionUri: vscode.Uri): BreakpointIconPaths {
    const sourceEnabled = vscode.Uri.joinPath(extensionUri, 'resources', 'icons', 'breakpoint-enabled.svg');
    const sourceDisabled = vscode.Uri.joinPath(extensionUri, 'resources', 'icons', 'breakpoint-disabled.svg');
    const functionEnabled = vscode.Uri.joinPath(extensionUri, 'resources', 'icons', 'breakpoint-function-enabled.svg');
    const functionDisabled = vscode.Uri.joinPath(extensionUri, 'resources', 'icons', 'breakpoint-function-disabled.svg');

    const toTheme = (uri: vscode.Uri): BreakpointIconThemePaths => ({ light: uri, dark: uri });

    const buildSet = (enabled: vscode.Uri, disabled: vscode.Uri): BreakpointIconSet => ({
        enabled: toTheme(enabled),
        disabled: toTheme(disabled)
    });

    return {
        source: buildSet(sourceEnabled, sourceDisabled),
        function: buildSet(functionEnabled, functionDisabled),
        generic: buildSet(sourceEnabled, sourceDisabled)
    };
}

export class BreakpointItem extends vscode.TreeItem {
    constructor(public readonly breakpoint: vscode.Breakpoint, iconPaths: BreakpointIconPaths) {
        super(getPrimaryLabel(breakpoint), vscode.TreeItemCollapsibleState.None);
        this.contextValue = 'breakpoint';
        const iconSet = getIconSet(breakpoint, iconPaths);
        this.iconPath = breakpoint.enabled ? iconSet.enabled : iconSet.disabled;

        if (isToggleableBreakpoint(breakpoint)) {
            this.checkboxState = {
                state: breakpoint.enabled
                    ? vscode.TreeItemCheckboxState.Checked
                    : vscode.TreeItemCheckboxState.Unchecked,
                tooltip: breakpoint.enabled ? 'Disable breakpoint' : 'Enable breakpoint'
            };
        }

        const description = getRowDescription(breakpoint);
        const stateBadges = formatStateBadges(breakpoint);
        const descriptionSegments = [description, stateBadges].filter((segment): segment is string => Boolean(segment));
        if (descriptionSegments.length) {
            this.description = descriptionSegments.join('   ');
        }

        const resourceUri = getBreakpointUri(breakpoint);
        if (resourceUri) {
            this.resourceUri = resourceUri;
        }

        this.tooltip = buildTooltip(breakpoint);

        const command = getOpenCommand(breakpoint);
        if (command) {
            this.command = command;
        }
    }
}

export function getBreakpointUri(breakpoint: vscode.Breakpoint): vscode.Uri | undefined {
    if (breakpoint instanceof vscode.SourceBreakpoint) {
        return breakpoint.location.uri;
    }
    return undefined;
}

function getRelativePath(uri: vscode.Uri): string {
    const relative = vscode.workspace.asRelativePath(uri, false);
    return relative || uri.fsPath;
}

function getPrimaryLabel(breakpoint: vscode.Breakpoint): string {
    const uri = getBreakpointUri(breakpoint);
    if (uri) {
        const relativePath = getRelativePath(uri);
        return path.basename(relativePath);
    }
    if (breakpoint instanceof vscode.FunctionBreakpoint) {
        return breakpoint.functionName ?? 'Function breakpoint';
    }
    return 'Breakpoint';
}

function getRowDescription(breakpoint: vscode.Breakpoint): string | undefined {
    const parts: string[] = [];

    if (breakpoint instanceof vscode.SourceBreakpoint) {
        parts.push(getLocationPart(breakpoint));
    }

    const metadata = getMetadataPart(breakpoint);
    if (metadata) {
        parts.push(metadata);
    }

    return parts.length ? parts.join(' • ') : undefined;
}

function getLocationPart(breakpoint: vscode.SourceBreakpoint): string {
    const relativePath = getRelativePath(breakpoint.location.uri);
    const dir = path.dirname(relativePath);
    const line = breakpoint.location.range.start.line + 1;
    return dir !== '.' ? `${dir}:${line}` : `:${line}`;
}

function getMetadataPart(breakpoint: vscode.Breakpoint): string | undefined {
    const parts: string[] = [];

    if (breakpoint instanceof vscode.SourceBreakpoint) {
        if (breakpoint.condition) {
            parts.push(`if ${breakpoint.condition}`);
        }
        if (breakpoint.hitCondition) {
            parts.push(`hit ${breakpoint.hitCondition}`);
        }
        if (breakpoint.logMessage) {
            parts.push(`log ${truncate(breakpoint.logMessage)}`);
        }
    }

    return parts.length ? parts.join(' | ') : undefined;
}

function buildTooltip(breakpoint: vscode.Breakpoint): vscode.MarkdownString {
    const tooltip = new vscode.MarkdownString(undefined, true);
    tooltip.isTrusted = true;
    tooltip.supportHtml = true;

    const rows: string[] = [
        `<strong>Status:</strong> ${breakpoint.enabled ? 'Enabled' : 'Disabled'}`
    ];

    if (breakpoint instanceof vscode.SourceBreakpoint) {
        const file = escapeHtml(getRelativePath(breakpoint.location.uri));
        const line = breakpoint.location.range.start.line + 1;
        const column = breakpoint.location.range.start.character + 1;
        rows.push(`<strong>Location:</strong> ${file}:${line}`);
        rows.push(`<strong>Column:</strong> ${column}`);

        if (breakpoint.condition) {
            rows.push(`<strong>Condition:</strong> ${escapeHtml(breakpoint.condition)}`);
        }
        if (breakpoint.hitCondition) {
            rows.push(`<strong>Hit Condition:</strong> ${escapeHtml(breakpoint.hitCondition)}`);
        }
        if (breakpoint.logMessage) {
            rows.push(`<strong>Log Message:</strong> ${escapeHtml(breakpoint.logMessage)}`);
        }
    } else if (breakpoint instanceof vscode.FunctionBreakpoint) {
        rows.push(`<strong>Function:</strong> ${escapeHtml(breakpoint.functionName ?? 'Unknown')}`);
    }

    tooltip.appendMarkdown(rows.join('<br/>'));
    return tooltip;
}

function getOpenCommand(breakpoint: vscode.Breakpoint): vscode.Command | undefined {
    if (!(breakpoint instanceof vscode.SourceBreakpoint)) {
        return undefined;
    }

    const { uri, range } = breakpoint.location;
    const selection = new vscode.Range(range.start, range.start);

    return {
        command: 'vscode.open',
        title: 'Open Breakpoint Location',
        arguments: [uri, { selection, preview: true } satisfies vscode.TextDocumentShowOptions]
    };
}

function truncate(value: string, maxLength = 40): string {
    return value.length > maxLength ? `${value.slice(0, maxLength)}…` : value;
}

function escapeMarkdown(text: string): string {
    return text.replace(/([\\*_`])/g, '\\$1');
}

function escapeHtml(text: string): string {
    return text.replace(/[&<>"']/g, (char) => {
        switch (char) {
            case '&':
                return '&amp;';
            case '<':
                return '&lt;';
            case '>':
                return '&gt;';
            case '"':
                return '&quot;';
            case '\'':
                return '&#39;';
            default:
                return char;
        }
    });
}

function getIconSet(breakpoint: vscode.Breakpoint, iconPaths: BreakpointIconPaths): BreakpointIconSet {
    if (breakpoint instanceof vscode.SourceBreakpoint) {
        return iconPaths.source;
    }
    if (breakpoint instanceof vscode.FunctionBreakpoint) {
        return iconPaths.function;
    }
    return iconPaths.generic;
}

function formatStateBadges(breakpoint: vscode.Breakpoint): string | undefined {
    const badges = getStateBadges(breakpoint);
    if (!badges.length) {
        return undefined;
    }
    return badges.map(({ label }) => label).join(' ');
}

type BreakpointBadge = {
    label: string;
    description: string;
};

function getStateBadges(breakpoint: vscode.Breakpoint): BreakpointBadge[] {
    const badges: BreakpointBadge[] = [];

    const hasCondition = Boolean(breakpoint.condition?.trim());
    const hasHitCondition = Boolean(breakpoint.hitCondition?.trim());
    const hasLogMessage = Boolean(breakpoint.logMessage?.trim());

    if (hasCondition) {
        badges.push({ label: 'C', description: 'Conditional breakpoint' });
    }
    if (hasHitCondition) {
        badges.push({ label: 'H', description: 'Hit condition' });
    }
    if (hasLogMessage) {
        badges.push({ label: 'M', description: 'Log message' });
    }

    return badges;
}

export function isToggleableBreakpoint(
    breakpoint: vscode.Breakpoint
): breakpoint is vscode.SourceBreakpoint | vscode.FunctionBreakpoint {
    return breakpoint instanceof vscode.SourceBreakpoint || breakpoint instanceof vscode.FunctionBreakpoint;
}
