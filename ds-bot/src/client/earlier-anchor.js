// The boundary between older parts and the current part stays put on prepend.
// Measuring this boundary excludes updates streaming below it. Read scrollTop
// after layout, so browser scroll anchoring is not applied a second time.
export function captureEarlierAnchor(scroller, feed) {
  if (!scroller || !feed || !feed.isConnected) return null
  const offset = feed.getBoundingClientRect().bottom - scroller.getBoundingClientRect().top
  return { scroller, feed, offset }
}

export function restoreEarlierAnchor({ scroller, feed, offset }) {
  if (!feed.isConnected || !scroller.contains(feed)) return
  const delta = feed.getBoundingClientRect().bottom - scroller.getBoundingClientRect().top - offset
  if (Math.abs(delta) >= 0.5) scroller.scrollTop += delta
}
