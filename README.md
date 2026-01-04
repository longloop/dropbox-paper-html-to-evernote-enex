# paper-html-to-enex

Convert Dropbox Paper HTML backups to Evernote ENEX format.

## Overview

This CLI tool parses HTML files exported from Dropbox Paper and produces ENEX files that can be imported into Evernote Desktop. It preserves text formatting, tables, and highlights by converting highlight colors to Evernote's inline CSS format.

## Quick Start

### Get Dropbox Paper HTML backups

Install the exporter tool: https://github.com/vasi/dropbox-paper-export-2020plus

```bash
dropbox-paper-export --formats html <output-folder>
```

### Install dependencies

```bash
yarn install 
```

### Convert a single file

```bash
node html-to-enex.js input.html -o output.enex -t "Note Title"
```

If `-t` is omitted, the script uses the first H1/H2 or the filename as the title.

### Batch convert a directory

```bash
mkdir -p out-enex
for f in *.html; do
  base=$(basename "$f" .html)
  node html-to-enex.js "$f" -o "out-enex/${base}.enex"
done
```

## Notes

- Preserves text formatting (bold, italic, etc.)
- Preserves tables and structure
- Images with http/https URLs are kept as-is; binary embedment is not yet supported
- Highlights are converted to Evernote's inline `--en-highlight` and `background-color` format

## License

MIT
