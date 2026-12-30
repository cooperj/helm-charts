// Single page site. The URL hash holds the state:
//   #/                        splash
//   #/install                 commands to add the repo
//   #/search?q=text           chart list, filtered
//   #/charts/<name>/<section> a chart's README, optionally at a section

const query = document.getElementById('query');
const results = document.getElementById('results');
const status = document.getElementById('status');
const readme = document.getElementById('readme');

let chartsRequest;
let shownChart;

async function fetchOk(url) {
    const response = await fetch(url, { cache: 'no-cache' });
    if (!response.ok) throw new Error(`${url}: ${response.status}`);
    return response;
}

function loadCharts() {
    chartsRequest ??= fetchOk('/charts.json').then((r) => r.json()).catch((error) => {
        chartsRequest = undefined; // try again next time
        throw error;
    });
    return chartsRequest;
}

function element(tag, text, className) {
    const node = document.createElement(tag);
    node.textContent = text;
    if (className) node.className = className;
    return node;
}

function parseHash() {
    const [path, search] = location.hash.replace(/^#\/?/, '').split('?');
    const [page, name, section] = path.split('/');
    return { page, name, section, q: new URLSearchParams(search).get('q') ?? '' };
}

function show(view) {
    document.body.classList.toggle('home', view === 'home');
    document.querySelectorAll('[data-view]').forEach((node) => {
        node.hidden = !node.dataset.view.split(' ').includes(view);
    });
}

async function renderResults() {
    let charts;
    try {
        charts = await loadCharts();
    } catch {
        status.textContent = 'Could not load the chart list. Reload to try again.';
        return;
    }
    const words = query.value.toLowerCase().split(/\s+/).filter(Boolean);
    const matches = charts.filter((chart) => {
        const text = `${chart.name} ${chart.description}`.toLowerCase();
        return words.every((word) => text.includes(word));
    });

    status.textContent = matches.length === 1 ? '1 chart' : `${matches.length} charts`;
    results.replaceChildren(...matches.map((chart) => {
        const tile = element('a', chart.name, 'action command-layer tile');
        tile.href = `#/charts/${encodeURIComponent(chart.name)}`;
        tile.append(element('span', chart.description), element('span', `Version ${chart.version}`));
        return tile;
    }));
}

// The same heading anchors that GitHub generates, so README links work
function slug(text) {
    return text.trim().toLowerCase().replace(/[^\p{L}\p{N}_\- ]/gu, '').replace(/ /g, '-');
}

function renderMarkdown(markdown, name) {
    const content = DOMPurify.sanitize(marked.parse(markdown), { RETURN_DOM_FRAGMENT: true });
    const seen = {};
    content.querySelectorAll('h1, h2, h3, h4').forEach((heading) => {
        const base = slug(heading.textContent);
        seen[base] = (seen[base] ?? -1) + 1;
        heading.id = `readme-${base}${seen[base] ? `-${seen[base]}` : ''}`;
    });
    content.querySelectorAll('a[href]').forEach((link) => {
        const href = link.getAttribute('href');
        if (href.startsWith('#')) {
            link.setAttribute('href', `#/charts/${name}/${href.slice(1)}`);
        } else if (/^https?:/.test(href)) {
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
        }
    });
    // Only blocks that name a language, so plain output isn't guessed at
    content.querySelectorAll('pre code[class*="language-"]').forEach((block) => hljs.highlightElement(block));
    return content;
}

async function renderChart(name, section) {
    if (shownChart !== name) {
        shownChart = undefined;
        readme.replaceChildren(element('p', 'Loading…'));
        let content;
        let loaded = false;
        try {
            const chart = (await loadCharts()).find((c) => c.name === name);
            if (!chart) {
                content = element('p', `There is no chart called "${name}".`);
            } else if (!chart.readme) {
                content = renderMarkdown(`# ${chart.name}\n\n${chart.description}\n\nVersion ${chart.version} has no README yet.`, name);
            } else {
                content = renderMarkdown(await (await fetchOk(`/readmes/${chart.name}.md`)).text(), name);
            }
            loaded = true;
        } catch {
            content = element('p', 'Could not load this chart. Reload to try again.');
        }
        // The user may have moved on while this was loading
        const now = parseHash();
        if (now.page !== 'charts' || now.name !== name) return;
        readme.replaceChildren(content);
        if (loaded) shownChart = name;
    }
    const target = section && document.getElementById(`readme-${section}`);
    if (target) target.scrollIntoView();
    else window.scrollTo(0, 0);
}

function route() {
    const { page, name, section, q } = parseHash();
    if (page === 'install') {
        show('install');
    } else if (page === 'search') {
        show('search');
        query.value = q;
        query.focus();
        renderResults();
    } else if (page === 'charts' && name) {
        show('chart');
        renderChart(name, section);
    } else {
        show('home');
    }
    document.title = page === 'charts' && name ? `${name} · Josh's Helm Charts` : "Josh's Helm Charts";
}

query.addEventListener('input', () => {
    // replaceState, so that typing doesn't fill the browser history
    history.replaceState(null, '', query.value ? `#/search?q=${encodeURIComponent(query.value)}` : '#/search');
    renderResults();
});

window.addEventListener('hashchange', route);
route();
