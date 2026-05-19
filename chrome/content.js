const ISSUE_KEY_PATTERN = /\b[A-Z][A-Z0-9]+-\d+\b/;
const BUTTON_ID = "jira-quick-copy-button";
const TOAST_ID = "jira-quick-copy-toast";
const INLINE_CLASS = "jira-quick-copy-inline";
const FLOATING_CLASS = "jira-quick-copy-floating";
const ANCHORED_CLASS = "jira-quick-copy-anchored";
const ANCHOR_RIGHT_OFFSET = 48;
const DEBUG_STORAGE_KEY = "jiraQuickCopyDebug";

let currentUrl = location.href;
let currentAnchor = null;
let lastButtonState = null;

function isDebugEnabled() {
  return window.localStorage.getItem(DEBUG_STORAGE_KEY) === "1";
}

function debugLog(message, details = {}) {
  if (!isDebugEnabled()) {
    return;
  }

  console.log(`[JiraQuickCopy] ${message}`, details);
}

function describeElement(element) {
  if (!element) {
    return null;
  }

  return {
    tagName: element.tagName,
    id: element.id || null,
    className: String(element.className || ""),
    text: element.textContent?.trim().slice(0, 80) || null,
    ariaLabel: element.getAttribute("aria-label"),
    testId: element.getAttribute("data-testid")
  };
}

function isExtensionElement(element) {
  return element instanceof Element && Boolean(element.closest(`#${BUTTON_ID}, #${TOAST_ID}`));
}

function mutationBelongsToExtension(mutation) {
  if (isExtensionElement(mutation.target)) {
    return true;
  }

  for (const node of [...mutation.addedNodes, ...mutation.removedNodes]) {
    if (isExtensionElement(node)) {
      return true;
    }
  }

  return false;
}

function issueKeyFromUrl() {
  const pathnameMatch = location.pathname.match(ISSUE_KEY_PATTERN);
  if (pathnameMatch) {
    return pathnameMatch[0];
  }

  const params = new URLSearchParams(location.search);
  const issueParams = [
    params.get("selectedIssue"),
    params.get("issueKey")
  ];

  for (const issueParam of issueParams) {
    const match = issueParam?.match(ISSUE_KEY_PATTERN);
    if (match) {
      return match[0];
    }
  }

  return null;
}

function issueKeyFromPage() {
  const titleCandidates = [
    document.querySelector("[data-testid='issue.views.issue-base.foundation.breadcrumbs.current-issue.item']")
  ];

  for (const candidate of titleCandidates) {
    const match = candidate?.textContent?.match(ISSUE_KEY_PATTERN);
    if (match) {
      return match[0];
    }
  }

  return null;
}

function findIssueKey() {
  const fromUrl = issueKeyFromUrl();
  if (fromUrl) {
    return fromUrl;
  }

  const fromPage = issueKeyFromPage();
  if (fromPage) {
    return fromPage;
  }

  return null;
}

function isUsableAnchor(element, issueKey) {
  if (!element || element.id === BUTTON_ID || element.id === TOAST_ID) {
    return false;
  }

  if (!element.textContent?.includes(issueKey)) {
    return false;
  }

  const rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.width < 260 && rect.height > 0 && rect.height < 56;
}

function findIssueKeyAnchor(issueKey) {
  const escapedKey = CSS.escape(issueKey);
  const candidates = [
    document.querySelector("[data-testid='issue.views.issue-base.foundation.breadcrumbs.current-issue.item']"),
    document.querySelector(`a[href*="${escapedKey}"]`),
    document.querySelector(`[aria-label*="${escapedKey}"]`)
  ];

  for (const candidate of candidates) {
    if (isUsableAnchor(candidate, issueKey)) {
      return candidate;
    }
  }

  return null;
}

function showToast(message) {
  let toast = document.getElementById(TOAST_ID);

  if (!toast) {
    toast = document.createElement("div");
    toast.id = TOAST_ID;
    document.body.appendChild(toast);
  }

  toast.textContent = message;
  toast.classList.add("is-visible");

  window.clearTimeout(showToast.timeoutId);
  showToast.timeoutId = window.setTimeout(() => {
    toast.classList.remove("is-visible");
  }, 1300);
}

function copyWithCopyEvent(text) {
  let clipboardWasSet = false;

  function onCopy(event) {
    event.preventDefault();
    event.stopPropagation();
    event.clipboardData?.setData("text/plain", text);
    clipboardWasSet = true;
  }

  document.addEventListener("copy", onCopy, true);

  try {
    const commandResult = document.execCommand("copy");
    const result = commandResult && clipboardWasSet;
    debugLog("copy event method finished", { text, commandResult, clipboardWasSet, result });
    return result;
  } finally {
    document.removeEventListener("copy", onCopy, true);
  }
}

function copyWithTemporarySelection(text) {
  const activeElement = document.activeElement;
  const selection = document.getSelection();
  const previousRanges = [];

  if (selection) {
    for (let index = 0; index < selection.rangeCount; index += 1) {
      previousRanges.push(selection.getRangeAt(index).cloneRange());
    }
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.top = "-9999px";
  textarea.style.left = "-9999px";
  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();
  textarea.setSelectionRange(0, textarea.value.length);

  try {
    const result = document.execCommand("copy");
    debugLog("temporary selection method finished", { text, result });
    return result;
  } finally {
    textarea.remove();

    selection?.removeAllRanges();
    for (const range of previousRanges) {
      selection?.addRange(range);
    }

    if (activeElement instanceof HTMLElement) {
      activeElement.focus({ preventScroll: true });
    }
  }
}

async function copyIssueKey(issueKey) {
  debugLog("copy started", { issueKey, activeElement: describeElement(document.activeElement) });

  if (copyWithCopyEvent(issueKey) || copyWithTemporarySelection(issueKey)) {
    await debugVerifyClipboard(issueKey);
    showToast(`Copied ${issueKey}`);
    return;
  }

  await navigator.clipboard.writeText(issueKey);
  debugLog("clipboard api method finished", { issueKey });
  await debugVerifyClipboard(issueKey);
  showToast(`Copied ${issueKey}`);
}

async function debugVerifyClipboard(expectedText) {
  if (!isDebugEnabled() || !navigator.clipboard?.readText) {
    return;
  }

  try {
    const actualText = await navigator.clipboard.readText();
    debugLog("clipboard verification", {
      expectedText,
      actualText,
      matches: actualText === expectedText
    });
  } catch (error) {
    debugLog("clipboard verification failed", {
      expectedText,
      errorName: error?.name,
      errorMessage: error?.message
    });
  }
}

function positionButtonNearAnchor(button, anchor) {
  const rect = anchor.getBoundingClientRect();
  const top = Math.max(8, rect.top + (rect.height - button.offsetHeight) / 2);
  const left = Math.min(
    window.innerWidth - button.offsetWidth - 8,
    rect.right + ANCHOR_RIGHT_OFFSET
  );

  if (button.style.top === `${top}px` && button.style.left === `${left}px`) {
    return;
  }

  button.style.top = `${top}px`;
  button.style.left = `${left}px`;

  debugLog("button positioned near anchor", {
    anchor: describeElement(anchor),
    anchorRect: rect,
    buttonRect: button.getBoundingClientRect(),
    top,
    left
  });
}

function updateButton() {
  const issueKey = findIssueKey();
  let button = document.getElementById(BUTTON_ID);

  if (!issueKey) {
    button?.remove();
    lastButtonState = null;
    return;
  }

  if (!button) {
    button = document.createElement("button");
    button.id = BUTTON_ID;
    button.type = "button";
    button.title = "Copy Jira issue key (Alt+J)";
    button.addEventListener("pointerdown", (event) => {
      debugLog("button pointerdown", {
        target: describeElement(event.target),
        elementFromPoint: describeElement(document.elementFromPoint(event.clientX, event.clientY)),
        clientX: event.clientX,
        clientY: event.clientY
      });
      event.stopPropagation();
    }, true);
    button.addEventListener("mousedown", (event) => {
      debugLog("button mousedown", {
        target: describeElement(event.target),
        elementFromPoint: describeElement(document.elementFromPoint(event.clientX, event.clientY)),
        clientX: event.clientX,
        clientY: event.clientY
      });
      event.stopPropagation();
    }, true);
    button.addEventListener("click", async (event) => {
      event.preventDefault();
      event.stopPropagation();

      const key = button.dataset.issueKey || findIssueKey();
      debugLog("button click", {
        key,
        target: describeElement(event.target),
        elementFromPoint: describeElement(document.elementFromPoint(event.clientX, event.clientY)),
        buttonRect: button.getBoundingClientRect(),
        currentAnchor: describeElement(currentAnchor)
      });

      if (!key) {
        showToast("No Jira issue key found");
        return;
      }

      await copyIssueKey(key).catch(() => showToast("Could not copy issue key"));
    });
  }

  const anchor = findIssueKeyAnchor(issueKey);
  const mode = anchor ? "anchored" : "floating";
  const state = {
    issueKey,
    mode,
    anchor: anchor || null
  };
  const stateIsUnchanged = lastButtonState
    && lastButtonState.issueKey === state.issueKey
    && lastButtonState.mode === state.mode
    && lastButtonState.anchor === state.anchor;

  if (anchor) {
    if (button.parentElement !== document.body) {
      document.body.appendChild(button);
    }

    if (!stateIsUnchanged) {
      button.textContent = "Copy";
      button.classList.add(ANCHORED_CLASS);
      button.classList.remove(INLINE_CLASS);
      button.classList.remove(FLOATING_CLASS);
    }

    currentAnchor = anchor;
    window.requestAnimationFrame(() => positionButtonNearAnchor(button, anchor));
  } else {
    if (button.parentElement !== document.body) {
      document.body.appendChild(button);
    }

    if (!stateIsUnchanged) {
      button.textContent = issueKey;
      button.classList.add(FLOATING_CLASS);
      button.classList.remove(ANCHORED_CLASS);
      button.classList.remove(INLINE_CLASS);
      button.removeAttribute("style");
    }

    currentAnchor = null;
  }

  if (!stateIsUnchanged) {
    button.setAttribute("aria-label", `Copy Jira issue key ${issueKey}`);
    button.dataset.issueKey = issueKey;
    lastButtonState = state;
    debugLog("button updated", {
      issueKey,
      mode,
      anchor: describeElement(anchor),
      button: describeElement(button)
    });
  }
}

function onKeydown(event) {
  if (!event.altKey || event.shiftKey || event.ctrlKey || event.metaKey) {
    return;
  }

  if (event.key.toLowerCase() !== "j") {
    return;
  }

  const issueKey = findIssueKey();

  if (!issueKey) {
    showToast("No Jira issue key found");
    return;
  }

  event.preventDefault();
  debugLog("keyboard shortcut", { issueKey });
  copyIssueKey(issueKey).catch(() => showToast("Could not copy issue key"));
}

function scheduleUpdate() {
  window.clearTimeout(scheduleUpdate.timeoutId);
  scheduleUpdate.timeoutId = window.setTimeout(updateButton, 100);
}

function onMutations(mutations) {
  if (mutations.every(mutationBelongsToExtension)) {
    return;
  }

  scheduleUpdate();
}

function watchUrlChanges() {
  window.setInterval(() => {
    if (currentUrl === location.href) {
      return;
    }

    currentUrl = location.href;
    debugLog("URL changed", { url: currentUrl });
    scheduleUpdate();
  }, 300);
}

function repositionButton() {
  const button = document.getElementById(BUTTON_ID);

  if (!button || !currentAnchor || !button.classList.contains(ANCHORED_CLASS)) {
    return;
  }

  positionButtonNearAnchor(button, currentAnchor);
}

document.addEventListener("keydown", onKeydown, true);
window.addEventListener("scroll", repositionButton, true);
window.addEventListener("resize", repositionButton);

debugLog("extension loaded", {
  url: location.href,
  userAgent: navigator.userAgent
});

new MutationObserver(onMutations).observe(document.documentElement, {
  childList: true,
  subtree: true,
  attributes: true,
  attributeFilter: [
    "aria-label",
    "data-testid",
    "href",
    "style"
  ]
});

scheduleUpdate();
watchUrlChanges();
