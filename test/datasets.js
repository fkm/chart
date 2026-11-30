// Node Dependencies
import assert from 'assert';
import EventEmitter from 'events';

// Local Dependencies
import Datasets from '../lib/classes/datasets';


describe('Datasets', function () {
	it('shares datasets with chart listeners and draws them', function () {
		let chart = new EventEmitter();
		let drawn = [];
		let group = {
			html() {},
			call(_draw, _chart, dataset) { drawn.push(dataset); },
			remove() {},
		};
		chart.viewport = { append: () => group };
		chart.innerWidth = 100;
		chart.xAxis = { scale: () => 0 };
		chart.yAxisLeft = { scale: () => 0 };
		let renderer = new Datasets(chart, {});
		let values = [{ key: 'temperature' }];
		let seen;
		chart.on('datasets', () => { seen = chart.datasets; });

		renderer.setDatasets(values);
		renderer.draw.flush();
		assert.strictEqual(seen, values);
		assert.deepStrictEqual(drawn, values);
		renderer.destroy();
	});
});
