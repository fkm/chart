// NPM Dependencies
import chroma from 'chroma-js';
import { scaleBand } from 'd3-scale';
import { line, area, curveMonotoneX, curveCatmullRom } from 'd3-shape';
import { isoBands } from 'marchingsquares';

// Local Dependencies
import { getColorConverter, getDatasetAxis } from './utilities';


export function interpolateGridIndex(values, index) {
	let lower = Math.max(0, Math.min(Math.floor(index), values.length - 1));
	let upper = Math.min(lower + 1, values.length - 1);
	return +values[lower] + (values[upper] - values[lower]) * (index - lower);
}

export default function drawDataset(selection, chart, dataset) {
	let getColor = dataset.type === 'marching' ? null : getColorConverter(dataset);
	let yAxis = getDatasetAxis(chart, dataset) === chart.yAxisRight
		? 'yAxisRight'
		: 'yAxisLeft';

	switch (dataset.type) {
		case 'marching': {
			let thresholds = dataset.thresholds || [20, 40, 60, 80, 100];
			let values = dataset.values.map(row => row.map(value => value == null ? 0 : value));

			selection
				.selectAll(`.dataset__marching--${dataset.key}`)
					.remove();

			let group_selection = selection
				.append('g')
					.attr('class', `dataset__marching dataset__marching--${dataset.key}`)
					.attr('clip-path', `url(#clip--${chart.config.key})`);

			thresholds.slice(0, -1).forEach((lower, index) => {
				let upper = thresholds[index + 1] + (index === thresholds.length - 2 ? 0.001 : 0);
				let rings = isoBands(values, lower, upper - lower);
				let path = rings.map(ring => ring.map((point, point_index) => {
					let x = chart.xAxis.scale(interpolateGridIndex(dataset.x, point[0]));
					let y = chart[yAxis].scale(interpolateGridIndex(dataset.levels, point[1]));
					return `${point_index ? 'L' : 'M'}${x},${y}`;
				}).join('') + 'Z').join('');
				let opacity = 0.25 + 0.6 * index / Math.max(1, thresholds.length - 2);

				group_selection
					.append('path')
						.attr('class', 'dataset__marching__band')
						.attr('fill', dataset.colors ? dataset.colors[index] : `rgba(120,120,120,${opacity})`)
						.attr('fill-rule', 'evenodd')
						.attr('stroke', 'none')
						.attr('d', path);
			});

			if (dataset.terrain != null) {
				let terrainValues = Array.isArray(dataset.terrain)
					? dataset.terrain
					: dataset.x.map(() => dataset.terrain);
				let terrain = area()
					.x((value, index) => chart.xAxis.scale(dataset.x[index]))
					.y0(chart[yAxis].scale(Math.min(...chart[yAxis].scale.domain())))
					.y1(value => chart[yAxis].scale(value));

				group_selection
					.append('path')
						.datum(terrainValues)
						.attr('class', 'dataset__marching__terrain')
						.attr('fill', '#8b6b4a')
						.attr('stroke', 'none')
						.attr('d', terrain);
			}
			break;
		}

		case 'line': {
			let path = line()
				.defined(datum => datum.y !== null)
				.x(datum => chart.xAxis.scale(datum.x))
				.y(datum => chart[yAxis].scale(datum.y))
				.curve(curveCatmullRom.alpha(0.5));

			selection
				.selectAll(`.dataset__line--${dataset.key}`)
					.remove();

			selection
				.append('path')
					.datum(dataset.values)
					.attr('class', `dataset__line dataset__line--${dataset.key}`)
					.attr('clip-path', `url(#clip--${chart.config.key})`)
					.attr('stroke', getColor(null))
					.attr('d', path);

			break;
		}

		case 'bars': {
			let interval = dataset.intervalMs > 0;
			let scale_band = scaleBand()
				.domain(dataset.values.map(datum => datum.x))
				.range(chart.xAxis.range)
				.padding(0.1);

			let bar_selection = selection
				.selectAll(`.dataset__bars--${dataset.key}`)
					.data(dataset.values.filter(datum => (
						Number.isFinite(datum.y1) && Number.isFinite(datum.y2)
					)));

			bar_selection
				.enter()
					.append('rect')
						.attr('class', `dataset__bars dataset__bars--${dataset.key}`)
						.attr('clip-path', `url(#clip--${chart.config.key})`)
						.attr('fill', datum => getColor(datum.y2 - datum.y1))
						.attr('x', datum => interval
							? chart.xAxis.scale(datum.x1)
							: scale_band(datum.x))
						.attr('y', datum => Math.min(
							chart[yAxis].scale(datum.y1), chart[yAxis].scale(datum.y2)
						))
						.attr('width', datum => interval
							? chart.xAxis.scale(datum.x2) - chart.xAxis.scale(datum.x1)
							: scale_band.bandwidth())
						.attr('height', datum => Math.abs(
							chart[yAxis].scale(datum.y1) - chart[yAxis].scale(datum.y2)
						));

			bar_selection
				.exit()
					.remove();

			break;
		}

		case 'polygon': {
			let polygon = area()
				.defined(datum => datum.y1 !== null && datum.y2 !== null)
				.x(datum => chart.xAxis.scale(datum.x))
				.y0(datum => chart[yAxis].scale(datum.y1))
				.y1(datum => chart[yAxis].scale(datum.y2))
				.curve(curveMonotoneX);

			selection
				.selectAll(`.dataset__polygon--${dataset.key}`)
					.remove();

			selection
				.append('path')
					.datum(dataset.values)
					.attr('class', `dataset__polygon dataset__polygon--${dataset.key}`)
					.attr('clip-path', `url(#clip--${chart.config.key})`)
					.attr('fill', getColor(null))
					.attr('d', polygon);

			break;
		}

		case 'static': {
			let datum = dataset.values[0];

			selection
				.selectAll(`.dataset__static--${dataset.key}`)
					.remove();

			let group_selection = selection
				.append('g')
					.attr('class', `dataset__static dataset__static--${dataset.key}`);

			if (datum.hasOwnProperty('y')) {
				group_selection
					.append('line')
						.attr('class', 'dataset__static__line')
						.attr('clip-path', `url(#clip--${chart.config.key})`)
						.attr('stroke', getColor(null))
						.attr('x1', 0)
						.attr('x2', chart.innerWidth)
						.attr('y1', chart[yAxis].scale(datum.y))
						.attr('y2', chart[yAxis].scale(datum.y) + 1);

				group_selection
					.append('text')
						.attr('class', 'dataset__static__label')
						.attr('fill', getColor(null))
						.attr('x', 10)
						.attr('y', chart[yAxis].scale(datum.y) - 6)
						.text(dataset.label);
			} else {
				group_selection
					.append('line')
						.attr('class', 'dataset__static__line')
						.attr('clip-path', `url(#clip--${chart.config.key})`)
						.attr('stroke', getColor(null))
						.attr('x1', chart.xAxis.scale(datum.x))
						.attr('x2', chart.xAxis.scale(datum.x) + 1)
						.attr('y1', 0)
						.attr('y2', chart.innerHeight);

				group_selection
					.append('text')
						.attr('class', 'dataset__static__label')
						.attr('fill', getColor(null))
						.attr('x', 0)
						.attr('y', 0)
						.attr('transform', `rotate(90) translate(5, -${chart.xAxis.scale(datum.x) + 8})`)
						.text(dataset.label);
			}
			break;
		}

		case 'area': {
			let datum = dataset.values[0];

			selection
				.selectAll(`.dataset__area--${dataset.key}`)
					.remove();

			let group_selection = selection
				.append('g')
					.attr('class', `dataset__area dataset__area--${dataset.key}`);

			if (datum.hasOwnProperty('x1')) {
				group_selection
					.append('rect')
						.attr('class', 'dataset__area__rect')
						.attr('clip-path', `url(#clip--${chart.config.key})`)
						.attr('fill', getColor(null))
						.attr('x', chart.xAxis.scale(datum.x1))
						.attr('y', 0)
						.attr('width', chart.xAxis.scale(datum.x2) - chart.xAxis.scale(datum.x1))
						.attr('height', chart.innerHeight);

				group_selection
					.append('text')
						.attr('class', 'dataset__area__label')
						.attr('fill', chroma(getColor(null)).darken(1).css())
						.attr('x', 0)
						.attr('y', 0)
						.attr('transform', `rotate(90) translate(5, -${chart.xAxis.scale(datum.x1) + 10})`)
						.text(dataset.label);
			} else {
				group_selection
					.append('rect')
						.attr('class', 'dataset__area__rect')
						.attr('clip-path', `url(#clip--${chart.config.key})`)
						.attr('fill', getColor(null))
						.attr('x', 0)
						.attr('width', chart.innerWidth)
						.attr('y', chart[yAxis].scale(datum.y1))
						.attr('height',
							chart.innerHeight - chart[yAxis].scale(
								datum.y2 - datum.y1
							)
						);

				group_selection
					.append('text')
						.attr('class', 'dataset__area__label')
						.attr('fill', chroma(getColor(null)).darken(1).css())
						.attr('x', 10)
						.attr('y', chart.innerHeight - chart[yAxis].scale(datum.y2) - 6)
						.text(dataset.label);
			}
			break;
		}
	}
}
