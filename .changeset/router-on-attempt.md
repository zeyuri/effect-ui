---
"@effect/ui": minor
---

`Router.blocked(key, { onAttempt })` sends a message for each navigation the block stops, so an app can ask "leave anyway?" before it lets the user go. The message is built from a `Router.BlockedNavigation`: a `Link` with its `href` and whether it is `external`, for a link click or a `<form method="get">`, or a `History` move with its `href` and `delta`, for a Back or forward the Router reverted. While such a block holds, `BrowserRouter` also stops links the routes don't parse and links to other origins, which loaded a new page despite the block before. To go ahead, end the block and navigate in the same `update`. `Router.blocked(key)` with no options works as before. The `Router` service gains `refuse`, and `block` takes an optional `onAttempt`.
