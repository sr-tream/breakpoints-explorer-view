import * as assert from 'assert';
import * as vscode from 'vscode';

const extensionId = 'sr-team.breakpoints-explorer-view';

suite('Breakpoints Explorer View', () => {
	test('registers commands', async () => {
		const extension = vscode.extensions.getExtension(extensionId);
		assert.ok(extension, `Extension ${extensionId} not found`);
		await extension?.activate();

		const commands = await vscode.commands.getCommands(true);
		assert.ok(commands.includes('breakpointsView.refresh'));
		assert.ok(commands.includes('breakpointsView.toggleBreakpoint'));
		assert.ok(commands.includes('breakpointsView.removeBreakpoint'));
		assert.ok(commands.includes('breakpointsView.addFunctionBreakpoint'));
		assert.ok(commands.includes('breakpointsView.removeAllBreakpoints'));
		assert.ok(commands.includes('breakpointsView.editBreakpoint'));
	});
});
