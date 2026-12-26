# mdlinks

Find broken links to local files and headings in Markdown documentation. Works offline, with no dependencies.

*Markdown hujjatlardagi ishlamaydigan ichki havolalarni topadi.*

## Usage

Requires Node.js 20 or newer. Copy `mdlinks.js` into your project, then:

```sh
node mdlinks.js              # every Markdown file under the current folder
node mdlinks.js README.md docs/
```

Example output:

```
docs/setup.md:14: file not found: instal.md
README.md:32: heading not found: #configuraton
9 files checked, 2 broken links
```

It checks inline links, images, reference links and HTML `href`/`src`, and understands the heading anchors GitHub generates. Links inside code blocks and comments are ignored. The exit code is 1 when a link is broken, so you can run it in CI. Links that start with `/` are resolved from the folder where you run it.

## Known limits

- Web addresses are not checked.
- Reference links are checked where they are defined. A reference with no definition is not reported.
- On Windows and macOS, a wrong upper or lower case letter in a file name may go unnoticed.

## License

MIT
