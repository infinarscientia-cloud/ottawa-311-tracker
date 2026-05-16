# Ottawa 311 Ward Response Tracker

**By Infinar Scientia — Ottawa civic intelligence**

A live, open-source dashboard that visualizes City of Ottawa 311 service request response times by ward — making service equity visible and measurable using public open data.

🔗 **Live site:** `https://infinarscientia-cloud.github.io/ottawa-311-tracker/`

---

## What it does

- Pulls live data from the [City of Ottawa Open Data portal](https://open.ottawa.ca) (311 Service Requests dataset)
- Calculates average response times per ward for resolved requests
- Lets you filter by service type and sort by response time or volume
- Highlights the fastest and slowest wards city-wide
- Falls back to sample data if the API is rate-limited from the browser

## Why it matters

311 response time varies significantly by ward. This tool makes those differences visible, enabling residents, journalists, and city staff to ask better questions about service equity across Ottawa.

## Data source

All data is sourced from the [City of Ottawa Open Data portal](https://open.ottawa.ca) under the [Open Government Licence – City of Ottawa](https://ottawa.ca/en/city-hall/open-transparent-and-accountable-government/open-data/about-open-data#open-data-licence).

Dataset: **311 Service Requests** — updated continuously by the City.

## Running locally

No build step required. Just open `index.html` in a browser, or serve with any static file server:

```bash
# Python
python3 -m http.server 8000

# Node
npx serve .
```

Then open `http://localhost:8000`.

## Deployment

This site is designed for [GitHub Pages](https://pages.github.com/). See the setup guide in the repo or follow these steps:

1. Fork or clone this repo
2. Push to your GitHub account
3. Go to **Settings → Pages → Source → Deploy from branch → main → / (root)**
4. Your site will be live at `https://YOUR-USERNAME.github.io/REPO-NAME`

## Contributing

Issues and pull requests welcome. If you find a data quality issue or have ideas for additional visualizations, open an issue.

## Contact

Questions or feedback: open an issue on this repository.

---

*Built with [Chart.js](https://www.chartjs.org/) and the City of Ottawa Open Data API. Not affiliated with the City of Ottawa.*
