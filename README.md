# Kilowatt Atlas

[![Check](https://github.com/JesleenAhd/industrial-energy-dashboard/actions/workflows/check.yml/badge.svg)](https://github.com/JesleenAhd/industrial-energy-dashboard/actions/workflows/check.yml) · [Latest release](https://github.com/JesleenAhd/industrial-energy-dashboard/releases/latest) · [MIT license](LICENSE)

Explore industrial energy, cost and demand from local CSV files in a dependency-free browser dashboard.

![Kilowatt Atlas dashboard with synthetic meter data](docs/dashboard.png)

## Open the dashboard

1. Download and extract the [release ZIP](https://github.com/JesleenAhd/industrial-energy-dashboard/releases/latest). Open **index.html** in a modern browser. No build, sign-in or server is needed.
2. Try the 24-hour, 7-day and 30-day views. Choose a meter, enter the cost per kWh and use the arrow keys on the trend chart to inspect individual intervals.
3. Choose **Export CSV** to download the filtered readings or get a template. Choose **Import CSV** to replace the demo with your own hourly data. **Load demo** restores the synthetic example.

The four-meter example is generated locally from a fixed seed. The app reads selected files into memory. It has no backend, analytics, remote assets or persistent storage. Refreshing resets the session. Keep private data outside the repository.

## CSV contract

```csv
timestamp,meter,kwh
2026-04-01T13:00:00Z,Assembly,127.52
2026-04-01T13:00:00Z,Cooling,54.08
2026-04-01T14:00:00Z,Assembly,132.1
2026-04-01T14:00:00Z,Cooling,52.9
```

Each row measures energy consumed during the hour starting at the given UTC timestamp. Convert cumulative meter counters to hourly differences before import. Do not include overlapping parent and child meters in the same total.

- UTF-8 text with the exact header above, three unquoted comma-separated fields and no blank rows between readings.
- Up to 8 MiB, 100,000 data rows and 24 meters. Names start with an ASCII letter or digit and may contain spaces, dots, underscores and hyphens. Maximum length is 40 characters.
- Use an exact UTC hour, one reading per meter per hour and nonnegative kWh with up to nine integer digits and six decimal places. Rows may arrive out of order.
- Invalid imports show a message and leave the previous dataset intact.

## What the numbers mean

| Metric | Calculation |
| --- | --- |
| Consumption | Sum of recorded kWh in the window ending at midnight UTC after the latest date in the file. The 24-hour view shows that calendar day. |
| Peak demand | Maximum **one-hour average kW** across hours with every selected meter present. Shorter demand spikes cannot be inferred. |
| Estimated cost | Recorded kWh × one flat USD rate. Taxes, demand charges and time-of-use rules are excluded. |
| Coverage | Number of readings divided by (hours × selected meter count). All meters present anywhere in the file are expected for the full window. |
| Energy mix | Recorded kWh per meter divided by total recorded kWh. No share is shown for an empty or zero total. |

Striped bars mark incomplete intervals. Dots indicate intervals with no readings. A measured zero remains a valid reading. Missing data can lower the displayed totals. Use the dashboard for exploration. Billing requires a verified tariff and interval data.

## Development

`energy.js` handles input validation, demo data and calculations. `app.js` renders the charts and table. Run the unit suite with Node.js 22 or later.

```sh
node --check app.js
node --test
```

Optional browser regression tests use Python and Playwright in a virtual environment.

```sh
python -m pip install "playwright>=1.50,<2"
python -m playwright install chromium --only-shell
python checks/browser_smoke.py
```

## Contributing

[Contribution guide](CONTRIBUTING.md) · [Report a bug](https://github.com/JesleenAhd/industrial-energy-dashboard/issues/new) · [MIT license](LICENSE)
