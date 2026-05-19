# Jira Quick Copy

Jira Quick Copy is a tiny Chrome extension that adds a convenient copy control
for Jira issue keys.

The extension currently targets Jira Cloud pages on `*.atlassian.net`.

## Install for development

1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Click **Load unpacked**.
4. Select the `chrome` directory from this repository.

## Project layout

```text
chrome/
  manifest.json
  content.js
  styles.css
  README.md
```

## Current status

This is an internal utility prototype. It is dependency-free and does not use a
build step.
