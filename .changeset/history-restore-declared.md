---
"@effect/ui": minor
---

An app can now keep components out of history restore unless they ask to be saved. Give the Router `restore: "declared"` (`BrowserRouter.layer`, `BrowserRouter.layerHash`, `Router.make` and `Router.memory` take it) and only components that set `restore` save their state into `history.state`; every other one starts from `init` after Back, forward and a reload. A component opts in with the new `restore: true`, which saves the Model and query results, or with a `restore` function as before. The default, `"all"`, keeps today's behaviour.
