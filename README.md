# Energy Optimizer

A browser-based tool to estimate and reduce electrical energy consumption.
By **Saifeddine Bejaoui**.

## Features
- Devices and light bulbs, including standby consumption
- Cable voltage drop and resistive losses
- Solar production estimate and transformer losses
- Monthly cost estimate, recommendations, and printable report
- Form data saved in your browser

## Run
Open `index.html` in a browser. No build step or external dependencies are required.

## Publish with GitHub Pages
For a public deployment, set the repository visibility to public, then choose **Settings > Pages > Deploy from a branch > main / (root) > Save**. The `index.html` file is at the repository root.

## Assumptions
The estimates use a 30-day month. Cable resistance uses copper resistivity 0.0225 and aluminium 0.036 ohm·mm²/m, with one-way length doubled for the circuit. Cable reactance and solar/load timing are not modelled. Solar is netted against consumption over the month. Battery capacity does not change totals. No-load transformer loss is counted for all 24 hours; full-load loss is scaled by the square of the load fraction during the entered loaded hours. Results are estimates, not a certified electrical study.

© 2027 Saifeddine Bejaoui
