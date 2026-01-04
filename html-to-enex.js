const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');
const argv = require('minimist')(process.argv.slice(2));

function usageAndExit() {
  console.log('Usage: node html-to-enex.js input.html -o output.enex -t "Title"');
  process.exit(1);
}

if (!argv._[0]) usageAndExit();

const inputPath = path.resolve(process.cwd(), argv._[0]);
const outPath = argv.o ? path.resolve(process.cwd(), argv.o) : path.resolve(process.cwd(), 'output.enex');
let title = argv.t || argv.title || '';

if (!fs.existsSync(inputPath)) {
  console.error('Input file not found:', inputPath);
  process.exit(2);
}

const rawHtml = fs.readFileSync(inputPath, 'utf8');

// Evernote's highlight format
const EVERNOTE_HIGHLIGHTS = {
  yellow: { hex: '#ffef9e', name: 'yellow' },
  red: { hex: '#fec1d0', name: 'red' },
  green: { hex: '#b7f7d1', name: 'green' },
  blue: { hex: '#d6e8fa', name: 'blue' }
};

function getEvernoteHighlight(hexColor) {
  if (!hexColor) return EVERNOTE_HIGHLIGHTS.yellow;
  
  const color = hexColor.toLowerCase().replace(/[#\s]/g, '');
  
  const colorMap = {
    'b5dcaf': 'green',
    'ffbfb5': 'red', 
    'd6e8fa': 'blue',
    'ffef9e': 'yellow',
    'fec1d0': 'red',
    'b7f7d1': 'green'
  };
  
  if (colorMap[color]) {
    return EVERNOTE_HIGHLIGHTS[colorMap[color]];
  }
  
  const r = parseInt(color.substr(0, 2), 16);
  const g = parseInt(color.substr(2, 2), 16);
  const b = parseInt(color.substr(4, 2), 16);
  
  if (g > r && g > b && g > 160) return EVERNOTE_HIGHLIGHTS.green;
  if (r > g && r > b && r > 160) return EVERNOTE_HIGHLIGHTS.red;
  if (b > r && b > g && b > 160) return EVERNOTE_HIGHLIGHTS.blue;
  if (r > 200 && g > 200 && b < 180) return EVERNOTE_HIGHLIGHTS.yellow;
  
  return EVERNOTE_HIGHLIGHTS.yellow;
}

console.log('Processing HTML file...');

const dom = new JSDOM(rawHtml);
const document = dom.window.document;

Array.from(document.querySelectorAll('script, link, style')).forEach(n => n.remove());

let highlightCount = 0;
Array.from(document.querySelectorAll('span, mark')).forEach(el => {
  const style = el.getAttribute('style') || '';
  const dataHighlight = el.getAttribute('data-highlight-color');
  
  let bgColor = null;
  
  if (dataHighlight && dataHighlight.startsWith('#')) {
    bgColor = dataHighlight;
  }
  
  if (!bgColor && style) {
    const varMatch = style.match(/var\([^,]+,\s*([#\w]+)\)/);
    if (varMatch) {
      bgColor = varMatch[1];
    }
    
    if (!bgColor) {
      const bgMatch = style.match(/background-color:\s*([#\w]+)/i);
      if (bgMatch && bgMatch[1].startsWith('#')) {
        bgColor = bgMatch[1];
      }
    }
  }
  
  if (bgColor) {
    const enHighlight = getEvernoteHighlight(bgColor);
    
    el.setAttribute('style', `--en-highlight:${enHighlight.name};background-color: ${enHighlight.hex};`);
    
    el.removeAttribute('data-highlight-color');
    
    highlightCount++;
    
    if (highlightCount <= 5) {
      console.log(`  Highlight ${highlightCount}: "${el.textContent.substring(0, 30)}..." -> ${enHighlight.name}`);
    }
  }
  
  Array.from(el.attributes).forEach(attr => {
    const name = attr.name;
    if (name.startsWith('on') || name === 'role' || name === 'aria-details' || 
        (name.startsWith('data-') && name !== 'data-emoji-ch')) {
      el.removeAttribute(name);
    }
  });
});

console.log(`Converted ${highlightCount} highlights total`);

Array.from(document.querySelectorAll('*')).forEach(el => {
  Array.from(el.attributes || []).forEach(attr => {
    if (/^on/i.test(attr.name)) {
      el.removeAttribute(attr.name);
    }
  });
  
  const cls = el.getAttribute('class');
  if (cls && (cls.includes('ace-') || cls.includes('comment-'))) {
    el.removeAttribute('class');
  }
  
  if (el.hasAttribute('dir')) {
    el.removeAttribute('dir');
  }
});

let bodyHtml = document.body.innerHTML;

bodyHtml = bodyHtml.replace(/\s+data-[a-z-]+="[^"]*"/gi, '');
bodyHtml = bodyHtml.replace(/\s+class="[^"]*"/gi, '');
bodyHtml = bodyHtml.replace(/\s+dir="[^"]*"/gi, '');

if (!title) {
  const h1 = document.querySelector('h1, h2');
  if (h1 && h1.textContent.trim()) {
    title = h1.textContent.trim();
  } else {
    title = path.basename(inputPath, path.extname(inputPath));
  }
}

const enmlBody = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE en-note SYSTEM "http://xml.evernote.com/pub/enml2.dtd">
<en-note>${bodyHtml}</en-note>`;

function formatEnexDate(d) {
  const iso = d.toISOString();
  return iso.replace(/[-:]/g, '').split('.')[0] + 'Z';
}

const now = new Date();
const created = formatEnexDate(now);
const updated = created;
const exportDate = formatEnexDate(now);

const enex = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE en-export SYSTEM "http://xml.evernote.com/pub/evernote-export4.dtd">
<en-export export-date="${exportDate}" application="html-to-enex" version="1.0">
  <note>
    <title>${escapeXml(title)}</title>
    <content><![CDATA[${enmlBody}]]></content>
    <created>${created}</created>
    <updated>${updated}</updated>
  </note>
</en-export>`;

fs.writeFileSync(outPath, enex, 'utf8');
console.log(`\nSuccess! Wrote ENEX to: ${outPath}`);
console.log(`Title: ${title}`);

function escapeXml(s) {
  return s.replace(/[<>&'\"]/g, function (c) {
    switch (c) {
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '&': return '&amp;';
      case '\'': return '&apos;';
      case '"': return '&quot;';
    }
  });
}