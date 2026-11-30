// Node Dependencies
import EventEmitter from 'events';

// NPM Dependencies
import { extent } from 'd3-array';
import { scaleLinear } from 'd3-scale';
import flattenDeep from 'lodash/flattenDeep';
import isNumber from 'lodash/isNumber';
import omit from 'lodash/omit';

// Local Dependencies
import ValueTicks from './ticks-value';
import Grid from './grid';
import { getDatasetAxis } from '../functions/utilities';


const TYPES_IGNORE = ['static', 'area'];

/**
 * @emits {AxisEvent} emitted when the values and scales are updated.
 */
export default class yAxis extends EventEmitter {
	constructor(chart, config, position) {
		super(...arguments);

		this.chart = chart;
		this.config = config;
		this.position = position;

		this.ticks = new ValueTicks(this, config.ticks);
		this.grid = new Grid(this, config);

		this.parseData = this.parseData.bind(this);
		this.update = this.update.bind(this);

		chart.on('datasets', this.parseData);
		chart.on('dimension', this.update);
	}

	adjustDomain() {
		let interval = this.config.ticks.major.interval || 1;
		let [min, max] = this.domain;

		min -= interval - Math.abs(min % interval);
		max += interval - Math.abs(max % interval);

		if (isNumber(this.config.min)) {
			min = Math.max(min, this.config.min);
		}

		if (isNumber(this.config.max)) {
			max = Math.min(max, this.config.max);
		}

		this.domain = [min, max];
	}

	parseData() {
		let values = this.chart.datasets
			.filter(dataset => !TYPES_IGNORE.includes(dataset.type))
			.filter(dataset => getDatasetAxis(this.chart, dataset) === this)
			.map(dataset => {
				if (Array.isArray(dataset.levels)) {
					return dataset.levels;
				}
				return dataset.values.map(datum => {
					return Object.values(omit(datum, ['x', 'x1', 'x2']));
				});
			});

		let domain = extent(flattenDeep(values));

		if (Array.isArray(this.config.domain)) {
			this.domain = this.config.domain.slice();
		} else if (domain[0] === undefined || domain[1] === undefined) {
			this.domain = null;
		} else {
			this.domain = domain;
			this.adjustDomain();
		}
		this.update();
	}

	update() {
		this.range = this.config.reverse
			? [0, this.chart.innerHeight]
			: [this.chart.innerHeight, 0];

		if (!this.domain) {
			this.scale = null;
			this.emit('axis');
			return;
		}

		this.scale = scaleLinear()
			.domain(this.domain)
			.range(this.range);

		this.emit('axis');
	}

	destroy() {
		this.chart.off('datasets', this.parseData);
		this.chart.off('dimension', this.update);

		this.ticks.destroy();
		this.grid.destroy();
	}
}

export class yAxisLeft extends yAxis {
	constructor() {
		super(...arguments, 'left');
	}
}

export class yAxisRight extends yAxis {
	constructor() {
		super(...arguments, 'right');
	}
}
