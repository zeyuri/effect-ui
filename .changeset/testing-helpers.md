---
"@effect/ui": minor
---

Scene helpers from Foldkit's test API. `HtmlScene` gains `tap`, a click whose pointer is a finger, `doubleClick`, two clicks and a `dblclick` as one interaction, and `hover`, which sends `pointerenter`. `expect(locator)` gains `toBeEmpty`, in every scene and play, and `toBeVisible` in `HtmlScene` and `HtmlPlay`, which reads the `hidden` attribute, closed dialogs, popovers and `details`, and inline `display` and `visibility`. `Locator.nth`, `Locator.first` and `Locator.last` pick one match by its place in document order. Locators are now pipeable, and `Locator.inside(container)` also works in a pipe: `button.pipe(Locator.inside(row))` threw before. A hand-written locator is built with the new `Locator.make(description, all)`.
