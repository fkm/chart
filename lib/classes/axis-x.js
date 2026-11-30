// Node Dependencies
import EventEmitter from 'events';

// NPM Dependencies
import { isDefined, keepUniqueDates, concatArrays, ascendingDates } from '@fkm/array';
import { extent } from 'd3-array';
import { axisBottom } from 'd3-axis';
import { scaleTime, scaleBand } from 'd3-scale';
import { timeMonth } from 'd3-time';
import { timeFormat } from 'd3-time-format';
import map from 'lodash/map';
import debounce from 'lodash/debounce';


/**
 * @emits {AxisEvent} emitted when the values and scales are updated.
 */
export default class xAxis extends EventEmitter {
	constructor(chart, config) {
		super(...arguments);

		this.chart = chart;
		this.config = config;

		// this.ticks = new TimeTicks(this, config.ticks);
		this.ticks = chart.viewport
			.append('g')
				.attr('class', 'ticks__x');

		this.parseData = this.parseData.bind(this);
		this.update = this.update.bind(this);
		this.draw = debounce(this.draw.bind(this), 10);

		chart.on('datasets', this.parseData);
		chart.on('dimension', this.update);
	}

	parseData() {
		this.dates = this.chart.datasets
			.map(dataset => dataset.type === 'marching' ? dataset.x : map(dataset.values, 'x'))
			.reduce(concatArrays, [])
			.filter(isDefined)
			.filter(keepUniqueDates)
			.sort(ascendingDates);

		let boundaries = this.chart.datasets
			.filter(dataset => dataset.type === 'bars' && dataset.intervalMs > 0)
			.map(dataset => dataset.values.map(datum => [datum.x1, datum.x2]))
			.reduce(concatArrays, [])
			.reduce(concatArrays, []);
		this.domain = extent(this.dates.concat(boundaries));

		this.update();
	}

	update() {
		this.range = [0, this.chart.innerWidth];

		if (!this.domain || !this.domain[0] || !this.domain[1]) {
			this.scale = null;
			this.axis = null;
			this.draw.cancel();
			this.ticks.html(null);
			return;
		}

		this.scale = scaleTime()
			.domain(this.domain)
			.range(this.range);

		this.scaleBand = scaleBand()
			.domain(this.dates)
			.range(this.range)
			.padding(0.1);

		this.axis = axisBottom(this.scale)
			.ticks(timeMonth.every(1))
			.tickFormat(this.config.tickFormat || timeFormat('%B'));

		if (this.config.tickValues) {
			this.axis.tickValues(this.config.tickValues(
				this.domain.slice(), this.dates.slice(), this.chart.innerWidth
			));
		}

		this.emit('axis');

		this.draw();
	}

	draw() {
		this.ticks
			.html(null)
			.attr('transform', `translate(0, ${this.chart.innerHeight})`)
			.call(this.axis);
	}

	destroy() {
		this.chart.off('datasets', this.parseData);
		this.chart.off('dimension', this.update);
		this.draw.cancel();
		this.ticks.remove();
	}
}
