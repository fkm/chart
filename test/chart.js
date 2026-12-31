// Node Dependencies
import assert from 'assert';

// NPM Dependencies
import { JSDOM } from 'jsdom';

// Local Dependencies
import Chart from '../lib/classes/chart';
import { getBarSet } from '../lib/functions/get-dataset';


describe('Chart lifecycle', function () {
	let dom;
	let chart;

	beforeEach(function () {
		dom = new JSDOM('<div id="chart"></div>');
		global.document = dom.window.document;
		global.window = dom.window;
		let container = document.getElementById('chart');
		Object.defineProperty(container, 'offsetWidth', { value: 500, configurable: true });
		Object.defineProperty(container, 'offsetHeight', { value: 300, configurable: true });
		chart = new Chart({
			key: 'test', container, xAxis: {},
			padding: { top: 10, right: 10, bottom: 20, left: 40 },
			yAxisLeft: { ticks: { major: { interval: 1, showLabels: true } } },
			yAxisRight: { unit: 'mm', ticks: { major: { interval: 1 } } },
			tooltip: { width: 100, radius: 3, margin: 5, format: '%Y' },
		});
	});

	afterEach(function () {
		if (chart) chart.destroy();
		dom.window.close();
		delete global.window;
		delete global.document;
	});

	it('draws updated data and clears it without stale scales', function () {
		let values = [{ x: new Date('2025-01-01T00:00:00Z'), y: 1 },
			{ x: new Date('2025-01-01T01:00:00Z'), y: 3 }];
		chart.setDatasets([{ key: 'test', type: 'line', color: 'red', values }]);
		chart.datasetRenderer.draw.flush();
		assert.ok(document.querySelector('.dataset__line').getAttribute('d'));
		chart.setSources(['https://open-meteo.com/']);
		chart.sources.draw.flush();
		assert.ok(document.querySelector('.sources__link'));
		chart.setDatasets([]);
		chart.datasetRenderer.draw.flush();
		assert.strictEqual(document.querySelector('.dataset__line'), null);
		assert.strictEqual(chart.xAxis.scale, null);
		assert.strictEqual(chart.yAxisLeft.scale, null);
	});

	it('uses independent axes for series and tooltip markers', function () {
		let date = new Date('2025-01-01T00:00:00Z');
		let later = new Date('2025-01-01T01:00:00Z');
		chart.setDatasets([
			{ key: 'temp', type: 'line', color: 'red', unit: 'C',
				values: [{ x: date, y: -4 }, { x: later, y: 2 }] },
			{ key: 'rain', type: 'line', color: 'blue', unit: 'mm',
				values: [{ x: date, y: 2 }, { x: later, y: 5 }] },
		]);
		chart.datasetRenderer.draw.flush();
		assert.ok(chart.yAxisLeft.domain[0] < -4);
		assert.ok(chart.yAxisRight.domain[1] > 5);
		chart.emit('glassmove', { x: 0, y: 10 });
		let circles = document.querySelectorAll('.tooltip__circle');
		assert.strictEqual(circles.length, 2);
		let rain = document.querySelector('.tooltip__circle[fill="blue"]');
		assert.strictEqual(+rain.getAttribute('cy'), chart.yAxisRight.scale(2));
	});

	it('orders tooltip rows and circles by their position on each axis', function () {
		let first = new Date('2025-01-01T00:00:00Z');
		let second = new Date('2025-01-01T01:00:00Z');
		chart.yAxisLeft.config.domain = [0, 10];
		chart.yAxisRight.config.domain = [0, 100];
		chart.setDatasets([
			{ key: 'temp', label: 'Temperature', type: 'line', color: 'red',
				values: [{ x: first, y: 2 }, { x: second, y: 8 }] },
			{ key: 'rain', label: 'Rain', type: 'line', color: 'blue', unit: 'mm',
				values: [{ x: first, y: 90 }, { x: second, y: 20 }] },
		]);
		chart.datasetRenderer.draw.flush();

		for (let [date, labels, colors] of [
			[first, ['Rain', 'Temperature'], ['blue', 'red']],
			[second, ['Temperature', 'Rain'], ['red', 'blue']],
		]) {
			chart.emit('glassmove', { x: chart.xAxis.scale(date), y: 10 });
			let rows = document.querySelectorAll('.tooltip__list dt');
			let circles = document.querySelectorAll('.tooltip__circle');
			assert.deepStrictEqual(Array.from(rows, row => row.textContent), labels);
			assert.deepStrictEqual(Array.from(circles, circle => circle.getAttribute('fill')), colors);
			assert.ok(+circles[0].getAttribute('cy') < +circles[1].getAttribute('cy'));
		}
	});

	it('uses configurable tick and tooltip formatters across DST', function () {
		let formatter = new Intl.DateTimeFormat('en-GB', {
			timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit',
			timeZoneName: 'shortOffset', hourCycle: 'h23',
		});
		let config = {
			...chart.config,
			xAxis: { tickValues: (_domain, dates) => dates,
				tickFormat: date => formatter.format(date) },
			tooltip: { ...chart.config.tooltip, format: date => formatter.format(date) },
		};
		chart.destroy();
		chart = new Chart(config);
		chart.update.flush();
		let first = new Date('2025-10-26T00:00:00Z');
		let second = new Date('2025-10-26T01:00:00Z');
		chart.setDatasets([{ key: 'test', type: 'line', color: 'red',
			values: [{ x: first, y: 1 }, { x: second, y: 2 }] }]);
		chart.xAxis.draw.flush();
		let labels = Array.from(document.querySelectorAll('.ticks__x .tick text'));
		assert.deepStrictEqual(labels.map(node => node.textContent), [
			'02:00 GMT+2', '02:00 GMT+1',
		]);
		chart.emit('glassmove', { x: chart.xAxis.scale(second), y: 10 });
		assert.strictEqual(document.querySelector('.tooltip__datetime').textContent,
			'02:00 GMT+1');
	});

	it('draws preceding-hour bars on the time scale and omits nulls', function () {
		let start = Date.parse('2025-03-30T00:00:00Z');
		let data = Array.from({ length: 168 }, (_, index) => ({
			date: new Date(start + index * 3600000), sun: index === 1 ? null : index,
		}));
		let bars = getBarSet(data, { key: 'sun', color: 'gold', intervalMs: 3600000 });
		chart.setDatasets([bars]);
		chart.datasetRenderer.draw.flush();
		assert.strictEqual(+chart.xAxis.domain[0], start - 3600000);
		assert.strictEqual(+chart.xAxis.domain[1], start + 167 * 3600000);
		let rectangles = document.querySelectorAll('.dataset__bars');
		assert.strictEqual(rectangles.length, 167);
		let first = rectangles[0];
		let intervalWidth = chart.xAxis.scale(data[0].date) - chart.xAxis.scale(bars.values[0].x1);
		assert.ok(Math.abs(+first.getAttribute('width') - intervalWidth) < 1e-8);
		let last = rectangles[rectangles.length - 1];
		assert.ok(Math.abs(+last.getAttribute('x') + +last.getAttribute('width') -
			chart.xAxis.scale(data[167].date)) < 1e-8);
		chart.emit('glassmove', { x: chart.xAxis.scale(data[1].date), y: 10 });
		assert.strictEqual(document.querySelector('.tooltip__list dd').textContent, '-');
	});

	it('selects the bar covering the pointer, not the nearest timestamp', function () {
		let first = new Date('2025-01-01T01:00:00Z');
		let second = new Date('2025-01-01T02:00:00Z');
		let data = [{ date: first, sun: 0 }, { date: second, sun: 30 }];
		chart.setDatasets([getBarSet(data, {
			key: 'sun', label: 'Sunshine', color: 'gold', intervalMs: 3600000,
		})]);
		chart.tooltip.formatter = date => date.toISOString();
		for (let time of ['2025-01-01T01:15:00Z', '2025-01-01T01:45:00Z']) {
			chart.emit('glassmove', { x: chart.xAxis.scale(new Date(time)), y: 10 });
			assert.strictEqual(document.querySelector('.tooltip__datetime').textContent,
				second.toISOString());
			assert.strictEqual(document.querySelector('.tooltip__list dd').textContent, '30');
		}
		chart.emit('glassmove', { x: chart.xAxis.scale(first), y: 10 });
		assert.strictEqual(document.querySelector('.tooltip__list dd').textContent, '0');
	});

	it('handles gaps, sparse series, and resizing without stale visuals', function () {
		let first = new Date('2025-03-30T00:00:00Z');
		let second = new Date('2025-03-30T01:00:00Z');
		let third = new Date('2025-03-30T02:00:00Z');
		chart.setDatasets([
			{ key: 'temp', label: 'Temperature', type: 'line', color: 'red',
				values: [{ x: first, y: 1 }, { x: second, y: null }, { x: third, y: 3 }] },
			{ key: 'rain', label: 'Rain', type: 'line', color: 'blue', unit: 'mm',
				values: [{ x: first, y: 2 }, { x: third, y: 4 }] },
		]);
		chart.datasetRenderer.draw.flush();
		let path = document.querySelector('.dataset__line--temp').getAttribute('d');
		assert.strictEqual((path.match(/M/g) || []).length, 2);
		chart.emit('glassmove', { x: chart.xAxis.scale(second), y: 10 });
		assert.deepStrictEqual(Array.from(document.querySelectorAll('.tooltip__list dd'))
			.map(node => node.textContent), ['-', '-']);
		Object.defineProperty(chart.container.node(), 'offsetWidth', { value: 700 });
		chart.update();
		chart.update.flush();
		chart.datasetRenderer.draw.flush();
		assert.notStrictEqual(document.querySelector('.dataset__line--temp').getAttribute('d'), path);
		chart.setDatasets([{ key: 'empty', type: 'line', color: 'red',
			values: [{ x: first, y: null }, { x: second, y: null }] }]);
		chart.datasetRenderer.draw.flush();
		assert.strictEqual(chart.yAxisLeft.scale, null);
		assert.strictEqual(document.querySelector('.dataset__line--temp'), null);
	});

	it('keeps default band bars and correctly draws stacked and negative values', function () {
		let first = new Date('2025-03-30T00:00:00Z');
		let second = new Date('2025-03-30T01:00:00Z');
		chart.setDatasets([{ key: 'bars', type: 'bars', color: 'gold', values: [
			{ x: first, y1: 2, y2: 5 }, { x: second, y1: 0, y2: -3 },
		] }]);
		chart.datasetRenderer.draw.flush();
		let bars = document.querySelectorAll('.dataset__bars');
		assert.strictEqual(bars.length, 2);
		assert.strictEqual(+bars[0].getAttribute('height'),
			Math.abs(chart.yAxisLeft.scale(2) - chart.yAxisLeft.scale(5)));
		assert.strictEqual(+bars[1].getAttribute('y'), chart.yAxisLeft.scale(0));
		assert.ok(+bars[0].getAttribute('width') > 0);
	});

	it('supports fixed domains and reversed axes for clipped bars', function () {
		let first = new Date('2025-03-30T00:00:00Z');
		let second = new Date('2025-03-30T01:00:00Z');
		chart.yAxisLeft.config.domain = [0, 60];
		chart.yAxisLeft.config.reverse = true;
		chart.setDatasets([{ key: 'sunshine', type: 'bars', color: 'gold', values: [
			{ x: first, y1: 0, y2: 75 }, { x: second, y1: 0, y2: 30 },
		] }]);
		chart.datasetRenderer.draw.flush();

		assert.deepStrictEqual(chart.yAxisLeft.domain, [0, 60]);
		assert.strictEqual(chart.yAxisLeft.scale(0), 0);
		assert.strictEqual(chart.yAxisLeft.scale(60), chart.innerHeight);
		let bars = document.querySelectorAll('.dataset__bars');
		assert.strictEqual(chart.datasets[0].values[0].y2, 75);
		assert.strictEqual(+bars[0].getAttribute('y'), 0);
		assert.ok(+bars[0].getAttribute('height') > chart.innerHeight);
		assert.strictEqual(bars[0].getAttribute('clip-path'), 'url(#clip--test)');
		assert.strictEqual(+bars[1].getAttribute('height'), chart.yAxisLeft.scale(30));
	});

	it('uses timezone callbacks across the spring DST transition', function () {
		let format = new Intl.DateTimeFormat('en-GB', {
			timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
		});
		chart.xAxis.config.tickValues = (_domain, dates, width) => {
			assert.strictEqual(width, 450);
			return dates;
		};
		chart.xAxis.config.tickFormat = date => format.format(date);
		let first = new Date('2025-03-30T00:00:00Z');
		let second = new Date('2025-03-30T01:00:00Z');
		chart.setDatasets([{ key: 'temp', type: 'line', color: 'red',
			values: [{ x: first, y: 1 }, { x: second, y: 2 }] }]);
		chart.xAxis.draw.flush();
		assert.deepStrictEqual(Array.from(document.querySelectorAll('.ticks__x .tick text'))
			.map(node => node.textContent), ['01:00', '03:00']);
	});

	it('draws marching grids and terrain on a linear axis', function () {
		let start = Date.UTC(2025, 0, 1);
		let dates = Array.from({ length: 6 }, (_, index) => new Date(start + index * 3600000));
		let dataset = {
			key: 'cloud', type: 'marching', x: dates, levels: [0, 1, 2, 3],
			values: [0, 40, 80, 100].map(value => Array(6).fill(value)),
			terrain: 0.5,
		};
		let points = path => Array.from(path.matchAll(/[ML]([^,]+),([^MLZ]+)/g),
			match => [Number(match[1]), Number(match[2])]);
		chart.yAxisLeft.config.min = 0;
		chart.yAxisLeft.config.max = 3;
		chart.setDatasets([dataset]);
		chart.datasetRenderer.draw.flush();
		assert.deepStrictEqual(chart.xAxis.domain.map(Number), [start, start + 5 * 3600000]);
		assert.deepStrictEqual(chart.yAxisLeft.domain, [0, 3]);
		assert.strictEqual(chart.yAxisLeft.scale(0), chart.innerHeight);
		assert.strictEqual(chart.yAxisLeft.scale(3), 0);
		assert.strictEqual(chart.yAxisLeft.scale(1.5), chart.innerHeight / 2);
		let bands = document.querySelectorAll('.dataset__marching__band');
		assert.strictEqual(bands.length, 4);
		for (let band of bands) {
			let vertices = points(band.getAttribute('d'));
			assert.ok(vertices.length > 0);
			assert.ok(vertices.every(([, y]) => y >= 0 && y <= chart.innerHeight));
			assert.strictEqual(band.getAttribute('fill-rule'), 'evenodd');
		}
		let firstBand = points(bands[0].getAttribute('d'));
		assert.ok(firstBand.every(([, y]) =>
			Math.abs(y - chart.yAxisLeft.scale(0.5)) < 1e-8 ||
			Math.abs(y - chart.yAxisLeft.scale(1)) < 1e-8));
		assert.ok(firstBand.some(([, y]) => Math.abs(y - chart.yAxisLeft.scale(0.5)) < 1e-8));
		assert.ok(firstBand.some(([, y]) => Math.abs(y - chart.yAxisLeft.scale(1)) < 1e-8));
		let terrain = document.querySelector('.dataset__marching__terrain');
		assert.strictEqual(document.querySelector('.dataset__marching').lastElementChild, terrain);
		assert.strictEqual(terrain.getAttribute('fill'), '#8b6b4a');
		let vertices = points(terrain.getAttribute('d'));
		assert.strictEqual(vertices.length, 12);
		assert.ok(vertices.slice(0, 6).every(([, y]) => y === chart.yAxisLeft.scale(0.5)));
		assert.ok(vertices.slice(6).every(([, y]) => y === chart.yAxisLeft.scale(0)));

		let terrainValues = [0, 0.5, 1, 1.5, 2, 3];
		chart.setDatasets([{ ...dataset, terrain: terrainValues }]);
		chart.datasetRenderer.draw.flush();
		vertices = points(document.querySelector('.dataset__marching__terrain').getAttribute('d'));
		assert.deepStrictEqual(vertices.slice(0, 6).map(([x]) => x),
			dates.map(date => chart.xAxis.scale(date)));
		assert.deepStrictEqual(vertices.slice(0, 6).map(([, y]) => y),
			terrainValues.map(value => chart.yAxisLeft.scale(value)));
		assert.ok(vertices.slice(6).every(([, y]) => y === chart.yAxisLeft.scale(0)));

		let withoutTerrain = { ...dataset };
		delete withoutTerrain.terrain;
		chart.setDatasets([withoutTerrain]);
		chart.datasetRenderer.draw.flush();
		assert.strictEqual(document.querySelector('.dataset__marching__terrain'), null);
		chart.emit('glassmove', { x: chart.xAxis.scale(dates[1]), y: 10 });
		assert.strictEqual(document.querySelectorAll('.tooltip__list dd').length, 0);
		chart.yAxisLeft.ticks.draw.flush();
		chart.yAxisLeft.grid.draw.flush();
		assert.ok(Array.from(document.querySelectorAll('.ticks__y__left__major .tick'))
			.every(tick => !tick.getAttribute('transform').includes('NaN')));
		let path = document.querySelector('.dataset__marching__band').getAttribute('d');
		Object.defineProperty(chart.container.node(), 'offsetWidth', { value: 700 });
		chart.update();
		chart.update.flush();
		chart.datasetRenderer.draw.flush();
		assert.notStrictEqual(document.querySelector('.dataset__marching__band').getAttribute('d'), path);
		chart.setDatasets([{ key: 'line', type: 'line', color: 'red', values: [
			{ x: dates[0], y: 1 }, { x: dates[1], y: 3 },
		] }]);
		chart.datasetRenderer.draw.flush();
		assert.ok(chart.yAxisLeft.scale(1) > chart.yAxisLeft.scale(3));
		assert.strictEqual(document.querySelector('.dataset__marching'), null);
	});

	it('uses a separate linear axis for marching grids', function () {
		let dates = Array.from({ length: 6 }, (_, index) =>
			new Date(Date.UTC(2025, 0, 1, index)));
		chart.setDatasets([
			{ key: 'temperature', label: 'Temperature', type: 'line', color: 'red', values: [
				{ x: dates[0], y: 10 }, { x: dates[1], y: 30 },
			] },
			{ key: 'cloud', type: 'marching', unit: 'mm', x: dates,
				levels: [0, 1, 2, 3], values: [0, 40, 80, 100].map(value => Array(6).fill(value)) },
		]);
		chart.datasetRenderer.draw.flush();
		assert.deepStrictEqual(chart.yAxisRight.domain, [-1, 4]);
		assert.ok(chart.yAxisRight.scale(0) > chart.yAxisRight.scale(3));
		assert.ok(document.querySelectorAll('.dataset__marching__band')[3].getAttribute('d'));
		let firstBand = document.querySelector('.dataset__marching__band').getAttribute('d');
		let firstY = Number(firstBand.match(/^M[^,]+,([^LZ]+)/)[1]);
		assert.ok(Math.abs(firstY - chart.yAxisRight.scale(0.5)) < 1e-8 ||
			Math.abs(firstY - chart.yAxisRight.scale(1)) < 1e-8);
		chart.emit('glassmove', { x: chart.xAxis.scale(dates[0]), y: 10 });
		assert.strictEqual(document.querySelector('.tooltip__list dd').textContent, '10');
		assert.strictEqual(document.querySelectorAll('.tooltip__list dd').length, 1);
	});

	it('cancels pending work on destroy', function (done) {
		chart.setDatasets([{ key: 'test', type: 'line', color: 'red',
			values: [{ x: new Date(), y: 1 }] }]);
		let destroyed = chart;
		chart.destroy();
		chart = null;
		assert.strictEqual(destroyed.eventNames().length, 0);
		setTimeout(() => {
			assert.strictEqual(document.querySelector('svg'), null);
			done();
		}, 40);
	});
});
