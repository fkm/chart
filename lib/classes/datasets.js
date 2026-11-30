// NPM Dependencies
import debounce from 'lodash/debounce';

// Local Dependencies
import drawDataset from '../functions/draw-dataset';
import { getDatasetAxis } from '../functions/utilities';


export default class Datasets {
	constructor(chart, config) {
		this.chart = chart;
		this.config = config;

		this.group = chart.viewport
			.append('g');

		this.draw = debounce(this.draw.bind(this), 10);

		chart.on('dimension', this.draw);
	}

	setDatasets(datasets) {
		this.chart.datasets = datasets;

		this.chart.emit('datasets');

		this.draw();
	}

	draw() {
		this.group.html(null);

		if (!this.chart.xAxis.scale) {
			return;
		}
		this.chart.datasets.forEach(
			dataset => {
				if (getDatasetAxis(this.chart, dataset).scale) {
					this.group.call(drawDataset, this.chart, dataset);
				}
			}
		);
	}

	destroy() {
		this.chart.off('dimension', this.draw);
		this.draw.cancel();

		this.group.remove();

	}
}
