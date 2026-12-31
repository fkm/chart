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
		this.drawLabel = this.drawLabel.bind(this);

		chart.on('datasets', this.parseData);
		chart.on('dimension', this.update);
		chart.on('config', this.drawLabel);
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
		this.drawLabel();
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

	drawLabel() {
		let { label, unit } = this.config;
		if (!this.domain || !label) {
			if (this.label) {
				this.label.remove();
				this.label = null;
			}
			return;
		}

		if (!this.label) {
			this.label = this.chart.viewport.append('text')
				.attr('class', `axis__label axis__label--${this.position}`)
				.attr('fill', 'currentColor')
				.attr('text-anchor', 'middle')
				.attr('y', '1.25em');
		}

		// Anchor at the outer edge of the padding so the text inset scales with the font.
		let { innerWidth, innerHeight, config } = this.chart;
		let right = this.position === 'right';
		let x = right ? innerWidth + config.padding.right : -config.padding.left;
		this.label
			.attr('transform', `translate(${x},${innerHeight / 2}) rotate(${right ? 90 : -90})`)
			.text(unit ? `${label} (${unit})` : label);
	}

	destroy() {
		this.chart.off('datasets', this.parseData);
		this.chart.off('dimension', this.update);
		this.chart.off('config', this.drawLabel);

		if (this.label) this.label.remove();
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
