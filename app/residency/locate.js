// Resolves a catalog search locator against the rendered reading node.
// Plain text zones return an exact character Range; table zones target the row
// or header element because the rendered cell layout does not preserve the
// catalog's " · " joined offsets.

function nthMatch(root, selector, ordinal) {
  const nodes = root.querySelectorAll(selector);
  return nodes[ordinal] ?? null;
}

function zoneElement(article, zone, ordinal) {
  const element = zoneNode(article, zone, ordinal);
  if (zone === 'note') {
    const body = article.querySelector('.note-body');
    return { element, hidden: Boolean(body && (body.hidden || !element)) };
  }
  return element;
}

function zoneNode(article, zone, ordinal) {
  switch (zone) {
    case 'title':
      return article.querySelector('.reading-title');
    case 'paragraph':
      return nthMatch(article, '.reading-text', ordinal);
    case 'caption':
      return article.querySelector('.note-toggle');
    case 'note':
      return nthMatch(article, '.note-body p', ordinal);
    case 'stepName':
      return nthMatch(article, '.procedure .step-title', ordinal);
    case 'stepDetail':
      return nthMatch(article, '.procedure li p', ordinal);
    case 'tableHeader':
      return article.querySelector('.reading-table thead');
    case 'tableRow':
      return nthMatch(article, '.reading-table tbody tr', ordinal);
    default:
      return null;
  }
}

function rangeFromOffsets(root, start, length) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let consumed = 0;
  let startNode = null;
  let startOffset = 0;
  let endNode = null;
  let endOffset = 0;
  const end = start + length;
  let node;
  while ((node = walker.nextNode())) {
    const len = node.data.length;
    if (startNode === null && start < consumed + len) {
      startNode = node;
      startOffset = start - consumed;
    }
    if (endNode === null && end <= consumed + len) {
      endNode = node;
      endOffset = end - consumed;
    }
    consumed += len;
  }
  if (!startNode || !endNode) return null;
  const range = document.createRange();
  range.setStart(startNode, startOffset);
  range.setEnd(endNode, endOffset);
  return range;
}

export function resolveLocate(article, locator, expected = '') {
  const found = zoneElement(article, locator.zone, locator.ordinal ?? 0);
  const element = found instanceof Element ? found : found?.element ?? null;
  const hidden = Boolean(found && !(found instanceof Element) && found.hidden);
  if (!element) {
    return { status: hidden ? 'pending' : 'missing', element: null, range: null };
  }
  if (locator.zone === 'tableRow' || locator.zone === 'tableHeader' ||
      locator.zone === 'caption') {
    const range = document.createRange();
    range.selectNodeContents(element);
    return { status: 'ready', element, range };
  }
  const range = rangeFromOffsets(element, locator.offset, locator.length);
  if (!range) return { status: 'missing', element, range: null };
  if (expected && range.toString().toLowerCase() !== expected.toLowerCase()) {
    return { status: 'missing', element, range: null };
  }
  return { status: 'ready', element, range };
}
