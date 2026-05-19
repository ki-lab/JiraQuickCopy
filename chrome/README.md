# Jira Quick Copy

Tiny Chrome extension that adds a fixed copy button on Jira Cloud issue pages.

It detects the current Jira issue key, displays it in a small button, and copies
it to the clipboard when clicked. You can also press `Alt+J`.

## Install locally

1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Click **Load unpacked**.
4. Select this directory:

   ```text
   ~/Projects/JiraQuickCopy/chrome
   ```

5. Open a Jira Cloud issue page on `*.atlassian.net`.

## Current behavior

- Matches Jira Cloud pages under `https://*.atlassian.net/*`.
- Reads issue keys from the URL first, then from visible page content.
- Shows a small inline button next to the detected issue key when possible.
- Falls back to a bottom-right floating button when Jira does not expose a small
  issue key element.
- Copies the issue key with a click or `Alt+J`.

## Notes

This is intentionally dependency-free and does not use a build step. Reload the
extension from `chrome://extensions` after editing the files.

## Debugging

Enable debug logs from the Jira page console:

```js
localStorage.setItem("jiraQuickCopyDebug", "1");
location.reload();
```

Disable them again:

```js
localStorage.removeItem("jiraQuickCopyDebug");
location.reload();
```

Debug logs are prefixed with `[JiraQuickCopy]`.
