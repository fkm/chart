// Node Dependencies
import assert from 'assert';

// NPM Dependencies
import { JSDOM } from 'jsdom';

// Local Dependencies
import Chart from '../lib/classes/chart';


describe('Y-axis labels', function () {
	let dom, chart, container;
	let values = [{ x: new Date(0), y: 1 }, { x: new Date(3600000), y: 2 }];
	let temperature = { key: 'temp', type: 'line', color: 'red', values };
	let rain = { key: 'rain', type: 'line', color: 'blue', unit: 'mm', values };

	beforeEach(function () {
		dom = new JSDOM('<div id="chart"></div>');
		global.document = dom.window.document;
		global.window = dom.window;
		container = document.getElementById('chart');
		Object.defineProperty(container, 'offsetWidth', { value: 500, configurable: true });
		Object.defineProperty(container, 'offsetHeight', { value: 300, configurable: true });
		chart = new Chart({
			key: 'test', container, xAxis: {},
			padding: { top: 10, right: 60, bottom: 20, left: 50 },
			yAxisLeft: { label: 'Temperatur', unit: '°C', reverse: true, ticks: { major: {} } },
			yAxisRight: { unit: 'mm', ticks: { major: {} } },
			tooltip: { width: 100, radius: 3, margin: 5, format: '%Y' },
		});
	});

	afterEach(function () {
		chart.destroy();
		dom.window.close();
		delete global.window;
		delete global.document;
	});

	function labels() {
		return Array.from(container.querySelectorAll('svg text.axis__label'), node => node.textContent);
	}

	it('only adds the unit when a label is configured', function () {
		chart.setDatasets([temperature, rain]);
		assert.deepStrictEqual(labels(), ['Temperatur (°C)']);
		chart.setConfig({ yAxisRight: { label: 'Niederschlag' } });
		assert.deepStrictEqual(labels(), ['Temperatur (°C)', 'Niederschlag (mm)']);
		chart.setConfig({ yAxisLeft: { label: 'Index', unit: '' }, yAxisRight: { label: '' } });
		assert.deepStrictEqual(labels(), ['Index']);
	});

	it('keeps one label per active axis as data changes', function () {
		chart.setConfig({ yAxisRight: { label: 'Rain' } });
		chart.setDatasets([temperature, rain]);
		chart.setDatasets([temperature, rain]);
		assert.deepStrictEqual(labels(), ['Temperatur (°C)', 'Rain (mm)']);
		chart.setDatasets([rain]);
		assert.deepStrictEqual(labels(), ['Rain (mm)']);
		chart.setDatasets([]);
		assert.deepStrictEqual(labels(), []);
	});

	it('centres the labels in the plot height after resizing', function () {
		chart.setConfig({ yAxisRight: { label: 'Rain' } });
		chart.setDatasets([temperature, rain]);
		Object.defineProperty(container, 'offsetWidth', { value: 700 });
		Object.defineProperty(container, 'offsetHeight', { value: 400 });
		chart.update();
		chart.update.flush();
		let left = container.querySelector('.axis__label--left');
		let right = container.querySelector('.axis__label--right');
		assert.strictEqual(left.getAttribute('transform'), 'translate(-50,185) rotate(-90)');
		assert.strictEqual(right.getAttribute('transform'), 'translate(650,185) rotate(90)');
	});
});
