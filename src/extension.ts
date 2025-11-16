// The module 'vscode' contains the VS Code extensibility API
// Import the module and reference it with the alias vscode in your code below
import * as vscode from 'vscode';
import { BreakpointItem, createBreakpointIconPaths, isToggleableBreakpoint } from './breakpointItem';
import { BreakpointsProvider } from './breakpointsProvider';

// This method is called when your extension is activated
// Your extension is activated the very first time the command is executed
export function activate(context: vscode.ExtensionContext) {
	const iconPaths = createBreakpointIconPaths(context.extensionUri);
	const treeDataProvider = new BreakpointsProvider(iconPaths);
	const treeView = vscode.window.createTreeView('customBreakpointsView', {
		treeDataProvider,
		manageCheckboxStateManually: true
	});
	context.subscriptions.push(treeView);

	void updateBreakpointContext();

	const changeListener = vscode.debug.onDidChangeBreakpoints(() => {
		void updateBreakpointContext();
		treeDataProvider.refresh();
	});
	context.subscriptions.push(changeListener);

	const checkboxListener = treeView.onDidChangeCheckboxState(async (event) => {
		for (const [item, checkboxState] of event.items) {
			const desiredState = checkboxState === vscode.TreeItemCheckboxState.Checked;
			const succeeded = await applyBreakpointState(item.breakpoint, desiredState, treeDataProvider);
			if (!succeeded) {
				await vscode.window.showWarningMessage('This breakpoint type cannot be toggled from the Breakpoints view.');
				// Refresh so the checkbox reflects the actual state
				treeDataProvider.refresh();
			}
		}
	});
	context.subscriptions.push(checkboxListener);

	const editCommand = vscode.commands.registerCommand(
		'breakpointsView.editBreakpoint',
		async (item?: BreakpointItem | vscode.Breakpoint) => {
			const breakpoint = resolveBreakpoint(item);
			if (!breakpoint) {
				await vscode.window.showInformationMessage('Select a breakpoint to edit.');
				return;
			}

			const edited = await editBreakpoint(breakpoint, treeDataProvider);
			if (!edited) {
				return;
			}
		}
	);

	const addFunctionBreakpointCommand = vscode.commands.registerCommand(
		'breakpointsView.addFunctionBreakpoint',
		async () => {
			const functionName = await vscode.window.showInputBox({
				prompt: 'Enter the function name for the new breakpoint',
				placeHolder: 'ex: myFunction',
				ignoreFocusOut: true,
				validateInput: (value) => (value.trim().length ? undefined : 'Function name is required.')
			});

			if (typeof functionName === 'undefined') {
				return;
			}

			const trimmedName = functionName.trim();
			const newBreakpoint = new vscode.FunctionBreakpoint(trimmedName);
			vscode.debug.addBreakpoints([newBreakpoint]);
			setTimeout(() => {
				treeDataProvider.refresh();
				void updateBreakpointContext();
			}, 50);
		}
	);

	const removeAllCommand = vscode.commands.registerCommand('breakpointsView.removeAllBreakpoints', async () => {
		if (!vscode.debug.breakpoints.length) {
			await vscode.window.showInformationMessage('There are no breakpoints to remove.');
			return;
		}

		const confirmation = await vscode.window.showWarningMessage(
			`Remove ${vscode.debug.breakpoints.length} breakpoint(s)?`,
			{ modal: true },
			'Yes'
		);

		if (confirmation === 'Yes') {
			vscode.debug.removeBreakpoints(vscode.debug.breakpoints);
			setTimeout(() => {
				treeDataProvider.refresh();
				void updateBreakpointContext();
			}, 50);
		}
	});

	const refreshCommand = vscode.commands.registerCommand('breakpointsView.refresh', () => {
		treeDataProvider.refresh();
		void updateBreakpointContext();
	});

	const removeCommand = vscode.commands.registerCommand(
		'breakpointsView.removeBreakpoint',
		async (item?: BreakpointItem | vscode.Breakpoint) => {
			const breakpoint = resolveBreakpoint(item);
			if (!breakpoint) {
				await vscode.window.showInformationMessage('Select a breakpoint to remove.');
				return;
			}

			vscode.debug.removeBreakpoints([breakpoint]);
		}
	);

	const toggleCommand = vscode.commands.registerCommand(
		'breakpointsView.toggleBreakpoint',
		async (item?: BreakpointItem | vscode.Breakpoint) => {
			const breakpoint = resolveBreakpoint(item);
			if (!breakpoint) {
				await vscode.window.showInformationMessage('Select a breakpoint to toggle.');
				return;
			}

			const succeeded = await applyBreakpointState(breakpoint, !breakpoint.enabled, treeDataProvider);
			if (!succeeded) {
				await vscode.window.showWarningMessage('This breakpoint type cannot be toggled from the Breakpoints view.');
			}
		}
	);

	context.subscriptions.push(
		addFunctionBreakpointCommand,
		editCommand,
		refreshCommand,
		removeCommand,
		removeAllCommand,
		toggleCommand
	);
}

export function deactivate() {
	// Nothing to clean up at the moment
}

function resolveBreakpoint(item?: BreakpointItem | vscode.Breakpoint): vscode.Breakpoint | undefined {
	if (!item) {
		return undefined;
	}

	if (item instanceof BreakpointItem) {
		return item.breakpoint;
	}

	return item;
}

async function updateBreakpointContext(): Promise<void> {
	const hasBreakpoints = vscode.debug.breakpoints.length > 0;
	await vscode.commands.executeCommand('setContext', 'debugBreakpointsExist', hasBreakpoints);
}

type BreakpointOverrides = {
	enabled?: boolean;
	condition?: string;
	hitCondition?: string;
	logMessage?: string;
};

function recreateBreakpoint(
	breakpoint: vscode.Breakpoint,
	overrides: BreakpointOverrides = {}
): vscode.Breakpoint | undefined {
	const enabled = overrides.enabled ?? breakpoint.enabled;
	const condition = overrides.condition ?? breakpoint.condition;
	const hitCondition = overrides.hitCondition ?? breakpoint.hitCondition;
	const logMessage = overrides.logMessage ?? breakpoint.logMessage;

	if (breakpoint instanceof vscode.SourceBreakpoint) {
		return new vscode.SourceBreakpoint(
			breakpoint.location,
			enabled,
			condition,
			hitCondition,
			logMessage
		);
	}

	if (breakpoint instanceof vscode.FunctionBreakpoint) {
		return new vscode.FunctionBreakpoint(
			breakpoint.functionName,
			enabled,
			condition,
			hitCondition,
			logMessage
		);
	}

	return undefined;
}

async function applyBreakpointState(
	breakpoint: vscode.Breakpoint,
	enabled: boolean,
	treeDataProvider: BreakpointsProvider
): Promise<boolean> {
	if (!isToggleableBreakpoint(breakpoint)) {
		return false;
	}

	if (breakpoint.enabled === enabled) {
		return true;
	}

	const replacement = recreateBreakpoint(breakpoint, { enabled });
	if (!replacement) {
		return false;
	}

	vscode.debug.removeBreakpoints([breakpoint]);
	vscode.debug.addBreakpoints([replacement]);

	setTimeout(() => treeDataProvider.refresh(), 50);
	return true;
}

async function editBreakpoint(
	breakpoint: vscode.Breakpoint,
	treeDataProvider: BreakpointsProvider
): Promise<boolean> {
	if (!isToggleableBreakpoint(breakpoint)) {
		await vscode.window.showWarningMessage('This breakpoint type cannot be edited from the Breakpoints view.');
		return false;
	}

	const condition = await promptOptionalField('Condition (leave blank to clear)', breakpoint.condition);
	if (condition === null) {
		return false;
	}

	const hitCondition = await promptOptionalField('Hit condition (leave blank to clear)', breakpoint.hitCondition);
	if (hitCondition === null) {
		return false;
	}

	const logMessage = await promptOptionalField('Log message (leave blank to clear)', breakpoint.logMessage);
	if (logMessage === null) {
		return false;
	}

	const replacement = recreateBreakpoint(breakpoint, {
		condition: normalizeOptionalInput(condition),
		hitCondition: normalizeOptionalInput(hitCondition),
		logMessage: normalizeOptionalInput(logMessage)
	});

	if (!replacement) {
		await vscode.window.showWarningMessage('Unable to edit this breakpoint.');
		return false;
	}

	vscode.debug.removeBreakpoints([breakpoint]);
	vscode.debug.addBreakpoints([replacement]);
	setTimeout(() => treeDataProvider.refresh(), 50);
	return true;
}

async function promptOptionalField(prompt: string, value?: string): Promise<string | null> {
	const result = await vscode.window.showInputBox({
		prompt,
		value: value ?? '',
		ignoreFocusOut: true
	});
	if (typeof result === 'undefined') {
		return null;
	}
	return result;
}

function normalizeOptionalInput(value: string): string | undefined {
	return value.trim().length ? value : undefined;
}
