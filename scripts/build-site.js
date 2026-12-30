// Builds what the website reads: charts.json, one README per chart and the
// libraries that render and highlight it.
//
//   npm run build     released charts, written into dist/
//   npm run preview   preview of the charts in charts/
//
// The preview is built in .site-preview/ and served on http://127.0.0.1:8000
// (set PORT to change it). It never touches dist/.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';
import { parse } from 'yaml';

process.chdir(resolve(import.meta.dirname, '..'));

const mode = process.argv[2];
if (![undefined, '--local'].includes(mode)) {
    console.error('Usage: node scripts/build-site.js [--local]');
    process.exit(1);
}

const readYaml = (file) => parse(readFileSync(file, 'utf8'));

// The latest version of each chart in the repository index, with the README
// from inside that release's package
function releasedCharts() {
    return Object.values(readYaml('dist/index.yaml').entries).map(([chart]) => {
        const archive = `dist/releases/${chart.name}-${chart.version}.tgz`;
        const files = execFileSync('tar', ['-tzf', archive], { encoding: 'utf8' }).split('\n');
        const path = `${chart.name}/README.md`;
        const readme = files.includes(path)
            ? execFileSync('tar', ['-xzOf', archive, path], { encoding: 'utf8' })
            : '';
        return { ...chart, readme };
    });
}

function localCharts() {
    return readdirSync('charts').map((dir) => {
        const file = join('charts', dir, 'README.md');
        const readme = existsSync(file) ? readFileSync(file, 'utf8') : '';
        return { ...readYaml(join('charts', dir, 'Chart.yaml')), readme };
    });
}

function write(out, charts) {
    rmSync(join(out, 'readmes'), { recursive: true, force: true });
    mkdirSync(join(out, 'readmes'), { recursive: true });

    const data = charts
        .sort((a, b) => a.name.localeCompare(b.name))
        .map(({ name, version, appVersion, description, readme }) => {
            if (readme) writeFileSync(join(out, 'readmes', `${name}.md`), readme);
            return { name, version, appVersion, description, readme: Boolean(readme) };
        });
    writeFileSync(join(out, 'charts.json'), `${JSON.stringify(data, null, 2)}\n`);

    const vendor = join(out, 'media', 'vendor');
    mkdirSync(vendor, { recursive: true });
    cpSync('node_modules/marked/lib/marked.umd.js', join(vendor, 'marked.js'));
    cpSync('node_modules/dompurify/dist/purify.min.js', join(vendor, 'purify.js'));
    cpSync('node_modules/marked/LICENSE', join(vendor, 'marked.LICENSE'));
    cpSync('node_modules/dompurify/LICENSE', join(vendor, 'purify.LICENSE'));
    cpSync('node_modules/@highlightjs/cdn-assets/highlight.min.js', join(vendor, 'highlight.js'));
    cpSync('node_modules/@highlightjs/cdn-assets/styles/github-dark.min.css', join(vendor, 'highlight.css'));
    cpSync('node_modules/@highlightjs/cdn-assets/LICENSE', join(vendor, 'highlight.LICENSE'));

    console.log(`Wrote ${data.length} charts to ${out}/`);
}

function serve(root, port) {
    const types = {
        '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript',
        '.json': 'application/json', '.md': 'text/markdown', '.yaml': 'text/yaml', '.png': 'image/png',
    };
    const base = resolve(root);
    createServer((request, response) => {
        try {
            const { pathname } = new URL(request.url, 'http://localhost');
            const file = join(base, decodeURIComponent(pathname === '/' ? '/index.html' : pathname));
            if (!file.startsWith(base + sep)) throw new Error('outside the site');
            const body = readFileSync(file);
            response.writeHead(200, { 'Content-Type': `${types[extname(file)] ?? 'application/octet-stream'}; charset=utf-8` });
            response.end(body);
        } catch {
            response.writeHead(404).end('Not found');
        }
    }).listen(port, '127.0.0.1', () => console.log(`Preview on http://127.0.0.1:${port} (Ctrl+C to stop)`));
}

if (!mode) {
    write('dist', releasedCharts());
} else {
    const out = '.site-preview';
    rmSync(out, { recursive: true, force: true });
    mkdirSync(out);
    for (const item of ['index.html', 'index.yaml', 'media']) {
        cpSync(join('dist', item), join(out, item), { recursive: true });
    }
    write(out, localCharts());
    serve(out, Number(process.env.PORT ?? 8000));
}
