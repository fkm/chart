# @fkm/chart
Chart widget built around D3.

## Usage
* `npm install --save-dev @fkm/chart`
* `import Chart, { getLineSet } from '@fkm/chart'`
* `let datasets = [getLineSet(data)];`
* `let chart = new Chart(config);`
* `chart.setDatasets(datasets);`

## Building

Use Node.js 22.12 or newer and run `npm install` followed by `npm run build`
to create the untracked `dist/bundle.mjs` ES module for modern browsers.
The package supports ESM imports; UMD, CommonJS and the `chart` browser global
are no longer supported. `npm pack` builds the module before packaging it.
Run `npm run test:build` after building to check the package and module.

## Time axis and tooltip

Dates must be JavaScript `Date` objects representing actual instants. By default,
the x-axis shows monthly ticks in the browser's local timezone and
`tooltip.format` accepts a D3 time-format string. Applications can provide
callbacks to control tick locations and format dates in another timezone:

```js
const dateLabel = new Intl.DateTimeFormat('de-CH', {
	timeZone: 'Europe/Berlin',
	day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
	timeZoneName: 'shortOffset',
});

const config = {
	// Other chart settings, including container, padding and yAxisLeft.
	xAxis: {
		tickValues: (domain, dates, width) => dates.filter((date, index) => {
			const spacing = Math.max(1, Math.ceil(dates.length / (width / 90)));
			return index % spacing === 0;
		}),
		tickFormat: date => dateLabel.format(date),
	},
	tooltip: {
		width: 250, radius: 4, margin: 10,
		format: date => dateLabel.format(date),
	},
};
```

`tickValues` receives the time domain, sorted sample dates and plot width in
pixels and returns an array of `Date` objects. `tickFormat` and a function
`tooltip.format` receive a `Date` and return a label. Callbacks are responsible
for timezone-aware tick selection and formatting; elapsed instants remain
unchanged across daylight-saving transitions.

## Y axes

Set `yAxisRight.unit` and match it with a dataset's `unit` to use the right
axis. Other datasets use the left axis. Each axis needs its own `ticks` config;
the unit may also be included in dataset labels for the tooltip.

Set `label` on either axis to display a vertical title next to its ticks.
An optional `unit` is appended in parentheses, as in `Temperature (°C)`.
A unit alone still selects an axis without adding a title. Leave enough
space in `padding.left` and `padding.right` for both the title and the ticks
(for example, 60 pixels on each side).

An axis can use a fixed domain and reversed vertical direction. `domain` fixes
the exact scale endpoints, while `reverse: true` places its minimum at the top
of the plot. Values outside a fixed domain are clipped to the plot area.

```js
config.yAxisRight = {
	label: 'Precipitation',
	unit: 'mm',
	ticks: { major: { interval: 1, showLabels: true } },
};
config.yAxisLeft = {
	label: 'Temperature',
	unit: '°C',
	domain: [0, 60],
	reverse: true,
	ticks: { major: { interval: 15, showLabels: true } },
};
const datasets = [
	getLineSet(data, { key: 'temperature', label: 'Temperature (°C)', color: 'red' }),
	getLineSet(data, { key: 'rain', label: 'Precipitation (mm)', color: 'blue', unit: 'mm' }),
];
```

## Hourly interval bars

`getBarSet(data, { key, color, intervalMs })` supports an optional positive
duration in milliseconds. Each bar spans from `date - intervalMs` to `date`,
and the tooltip selects the interval-ending `date`. The x-axis includes the
first interval's start. For hourly sunshine duration, use `intervalMs: 3600000`.
Without `intervalMs`, bars retain their original band-scale positioning.
Missing numeric values are omitted rather than shown as zero.

## Pressure contours

A `marching` dataset accepts `x` as an array of dates, `levels` as pressure
values in hPa, and `values` as rows corresponding to levels and columns to
dates. Optional `thresholds`, `colors`, and `surfacePressure` configure the
bands and terrain mask. Missing grid values are treated as zero.

An axis containing a marching dataset uses a logarithmic pressure scale, with
high pressure at the bottom. Other datasets assigned to that axis share the
same scale. Marching datasets do not appear in the point-value tooltip.

## License
Copyright 2020 Florian Mäder - Permission granted under the [MIT license](LICENSE).
