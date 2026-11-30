'use strict';

const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const test = require('node:test');
const { JSDOM } = require('jsdom');

function checkExports(chart) {
	assert.equal(typeof chart.default, 'function');
	assert.equal(typeof chart.getLineSet, 'function');
	assert.equal(typeof chart.getBarSet, 'function');
	assert.equal(typeof chart.getStackedSets, 'function');
	const date = new Date('2025-01-01T00:00:00Z');
	const line = chart.getLineSet([{ date, value: 3 }], { key: 'value' });
	assert.equal(line.type, 'line');
	assert.equal(+line.values[0].x, +date);
	assert.equal(line.values[0].y, 3);
}

function checkChart(chart, document) {
	const container = document.getElementById('chart');
	Object.defineProperty(container, 'offsetWidth', { value: 500 });
	Object.defineProperty(container, 'offsetHeight', { value: 300 });
	const instance = new chart.default({
		key: 'test',
		container,
		xAxis: {},
		padding: { top: 10, right: 10, bottom: 20, left: 40 },
		yAxisLeft: { ticks: { major: { interval: 1, showLabels: true } } },
		tooltip: { width: 100, radius: 3, margin: 5, format: '%Y' },
	});
	const data = [
		{ date: new Date('2025-01-01T00:00:00Z'), value: 1 },
		{ date: new Date('2025-01-01T01:00:00Z'), value: 3 },
	];
	instance.setDatasets([chart.getLineSet(data, { key: 'value', color: 'red' })]);
	instance.datasetRenderer.draw.flush();
	assert.ok(document.querySelector('.dataset__line').getAttribute('d'));
	instance.destroy();
	assert.equal(document.querySelector('svg'), null);
}

test('package resolves native ESM entry and renders a chart', async () => {
	const esm = await import('@fkm/chart');
	checkExports(esm);
	assert.throws(() => require('@fkm/chart'), {
		code: 'ERR_PACKAGE_PATH_NOT_EXPORTED',
	});
	assert.equal(
		require.resolve('@fkm/chart/lib/functions/get-dataset'),
		path.join(__dirname, '../lib/functions/get-dataset.js'),
	);

	const dom = new JSDOM('<div id="chart"></div>');
	global.document = dom.window.document;
	global.window = dom.window;
	try {
		checkChart(esm, dom.window.document);
	} finally {
		delete global.document;
		delete global.window;
		dom.window.close();
	}
});

test('package includes the ESM bundle but no UMD bundles', () => {
	const args = ['pack', '--dry-run', '--ignore-scripts', '--json'];
	const npm = process.env.npm_execpath;
	const output = execFileSync(npm ? process.execPath : 'npm',
		npm ? [npm, ...args] : args,
		{ cwd: path.join(__dirname, '..'), encoding: 'utf8' });
	const files = JSON.parse(output)[0].files.map(file => file.path);
	assert.ok(files.includes('dist/bundle.mjs'));
	assert.ok(!files.includes('dist/bundle.js'));
	assert.ok(!files.includes('dist/bundle.min.js'));
});
