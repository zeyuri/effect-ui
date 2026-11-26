/**
 * Locators over a minimal structural tree, so one locator works on a story's
 * view value and on `TestHost`'s rendered tree alike.
 *
 * A node is anything with some of `tag`, `attrs`, `text` and `children`:
 * an element has a `tag`, a text node has `text`. Locators match elements.
 * `text` matches the innermost elements whose text contains the string,
 * `attr` and `className` match by attribute, `testId` by a web
 * `data-testid` or a React Native `testID`, and `inside` narrows a locator
 * to the subtree of another. `and` and `not` combine locators, so
 * `li.row:not(.selected) button` is
 * `inside(and(tag("li"), className("row"), not(className("selected"))), tag("button"))`.
 *
 * **Example** (Finding a row's button)
 *
 * ```ts import.meta.vitest
 * import { Locator } from "@effect/ui/testing"
 *
 * const row = (id: string) => ({
 *   tag: "li",
 *   attrs: { "data-testid": id },
 *   children: [{ tag: "button", children: [{ text: "Save" }] }]
 * })
 * const tree = { tag: "ul", children: [row("row-1"), row("row-2")] }
 *
 * const button = Locator.get(tree, Locator.inside(Locator.testId("row-2"), Locator.text("Save")))
 * console.log(button === tree.children[1].children[0]) // true
 * ```
 *
 * @stability experimental
 * @since 0.1.0
 */
import { dual } from "effect/Function"
import * as Pipeable from "effect/Pipeable"

import { matcher, own } from "../internal/attrs.ts"

/**
 * The structural tree every locator runs over.
 *
 * **Details**
 *
 * `props` holds the typed values set with `.prop`, such as a field's
 * `value` and `checked`, which aren't attributes. A scene's view value and a
 * `TestHost` tree both have them, and a vocabulary's readers, such as
 * `HtmlLocator.value`, read them.
 *
 * @stability experimental
 * @category models
 * @since 0.1.0
 */
export interface Node {
  readonly tag?: string | undefined
  readonly attrs?: Readonly<Record<string, string | undefined>> | undefined
  readonly props?: Readonly<Record<string, unknown>> | undefined
  readonly text?: string | undefined
  readonly children?: ReadonlyArray<Node> | undefined
}

/**
 * Finds elements under a root, in document order.
 *
 * **Details**
 *
 * Build one with `make`, which makes it pipeable.
 *
 * @stability experimental
 * @category models
 * @since 0.1.0
 */
export interface Locator extends Pipeable.Pipeable {
  readonly description: string
  readonly all: <N extends Node>(root: N) => ReadonlyArray<N>
}

/**
 * The text of a node and everything under it.
 *
 * @stability experimental
 * @category getters
 * @since 0.1.0
 */
export const textOf = (node: Node): string => {
  let text = ""
  preorder(node, (node) => {
    if (node.text === undefined || node.tag !== undefined) return true
    text += node.text
    return false
  })
  return text
}

/**
 * Every element under `root`, `root` included, in document order.
 *
 * @stability experimental
 * @category getters
 * @since 0.1.0
 */
export const elements = <N extends Node>(root: N): ReadonlyArray<N> => {
  const out: Array<N> = []
  preorder(root, (node) => {
    if (node.tag !== undefined) out.push(node as N)
    return true
  })
  return out
}

/**
 * Visits nodes in document order without recursion. Returning false from
 * `visit` skips that node's children.
 */
const preorder = (root: Node, visit: (node: Node) => boolean): void => {
  const pending: Array<Node> = [root]
  while (pending.length > 0) {
    const node = pending.pop()!
    if (!visit(node)) continue
    const children = node.children
    if (children === undefined) continue
    for (let index = children.length - 1; index >= 0; index--) {
      const child = children[index]
      if (child !== undefined) pending.push(child)
    }
  }
}

/**
 * The elements directly under `node`. A node with children but no tag, such
 * as the content a story shows under a child's slots, is seen through.
 */
const childElements = (node: Node): ReadonlyArray<Node> => {
  const out: Array<Node> = []
  preorder(node, (child) => {
    if (child === node || child.tag === undefined) return true
    out.push(child)
    return false
  })
  return out
}

const proto = {
  pipe() {
    return Pipeable.pipeArguments(this, arguments)
  }
}

/**
 * A locator from its description, used in failure messages, and the function
 * that finds its matches under a root in document order.
 *
 * **When to use**
 *
 * Use to write a locator a vocabulary doesn't have. `HtmlLocator.role` is
 * one built this way.
 *
 * @stability experimental
 * @category constructors
 * @since 0.1.0
 */
export const make = (
  description: string,
  all: <N extends Node>(root: N) => ReadonlyArray<N>
): Locator => Object.assign(Object.create(proto), { description, all })

const where = (description: string, keep: (node: Node) => boolean): Locator =>
  make(description, (root) => elements(root).filter(keep))

/**
 * The innermost elements whose text contains `text`, or equals it with
 * `{ exact: true }`.
 *
 * @stability experimental
 * @category locators
 * @since 0.1.0
 */
export const text = (
  text: string,
  options?: { readonly exact?: boolean | undefined }
): Locator => {
  const matches = (node: Node) =>
    options?.exact === true
      ? textOf(node).trim() === text
      : textOf(node).includes(text)
  return where(
    `text ${JSON.stringify(text)}`,
    (node) => matches(node) && !childElements(node).some(matches)
  )
}

/**
 * Elements with the attribute `name`, equal to or matching `value` when one
 * is given.
 *
 * **Details**
 *
 * A string matches the whole value, so `attr("class", "row")` skips
 * `class="row selected"`; use `className` for that. A prefix is `/^prefix/`.
 *
 * @stability experimental
 * @category locators
 * @since 0.1.0
 */
export const attr = (name: string, value?: string | RegExp): Locator => {
  if (value === undefined) {
    return where(`[${name}]`, (node) => own(node.attrs, name) !== undefined)
  }
  const test = matcher(value)
  return where(
    `[${name}=${typeof value === "string" ? JSON.stringify(value) : value}]`,
    (node) => {
      const actual = own(node.attrs, name)
      return actual !== undefined && test(actual)
    }
  )
}

/**
 * Elements whose `class` has the token `name`, split on ASCII whitespace as
 * in CSS.
 *
 * @stability experimental
 * @category locators
 * @since 0.1.0
 */
export const className = (name: string): Locator =>
  where(
    `.${name}`,
    (node) =>
      name !== "" &&
      own(node.attrs, "class")?.split(/[\t\n\f\r ]/).includes(name) === true
  )

/**
 * Elements whose `data-testid` attribute, or React Native `testID` prop,
 * equals `id`.
 *
 * @stability experimental
 * @category locators
 * @since 0.1.0
 */
export const testId = (id: string): Locator =>
  where(
    `testId ${JSON.stringify(id)}`,
    (node) => own(node.attrs, "data-testid") === id || node.props?.testID === id
  )

/**
 * Elements with the tag `tag`.
 *
 * @stability experimental
 * @category locators
 * @since 0.1.0
 */
export const tag = (tag: string): Locator =>
  where(`<${tag}>`, (node) => node.tag === tag)

const insideOf = (container: Locator, locator: Locator): Locator =>
  make(`${locator.description} inside ${container.description}`, (root) => {
    const found = new Set<any>()
    for (const outer of container.all(root)) {
      for (const node of locator.all(outer)) {
        if (node !== outer) found.add(node)
      }
    }
    return elements(root).filter((node) => found.has(node))
  })

/**
 * Elements every locator finds.
 *
 * @stability experimental
 * @category combinators
 * @since 0.1.0
 */
export const and = (
  first: Locator,
  ...rest: ReadonlyArray<Locator>
): Locator =>
  make(
    [first, ...rest].map((locator) => locator.description).join(" and "),
    (root) => {
      const found = rest.map((locator) => new Set<Node>(locator.all(root)))
      return first.all(root).filter((node) =>
        found.every((set) => set.has(node))
      )
    }
  )

/**
 * Elements under the root, the root included, that `locator` doesn't find.
 *
 * **Details**
 *
 * `not(text("Save"))` also finds the ancestors of the innermost match, since
 * `text` finds only that one.
 *
 * @stability experimental
 * @category combinators
 * @since 0.1.0
 */
export const not = (locator: Locator): Locator =>
  make(`not ${locator.description}`, (root) => {
    const found = new Set<Node>(locator.all(root))
    return elements(root).filter((node) => !found.has(node))
  })

/**
 * What `locator` finds inside the elements `container` finds.
 *
 * **Details**
 *
 * Both forms take the container first: `inside(row, button)`, or
 * `button.pipe(Locator.inside(row))`.
 *
 * **Example** (Both forms)
 *
 * ```ts import.meta.vitest
 * import { Locator } from "@effect/ui/testing"
 *
 * const row = Locator.testId("row-2")
 * const save = Locator.text("Save")
 *
 * Locator.inside(row, save).description // => 'text "Save" inside testId "row-2"'
 * save.pipe(Locator.inside(row)).description // => 'text "Save" inside testId "row-2"'
 * ```
 *
 * @stability experimental
 * @category locators
 * @since 0.1.0
 */
export const inside: {
  (container: Locator): (locator: Locator) => Locator
  (container: Locator, locator: Locator): Locator
} = function(this: unknown, container: Locator, locator?: Locator) {
  return arguments.length === 1
    ? (locator: Locator) => insideOf(container, locator)
    : insideOf(container, locator!)
} as any

/**
 * The match of `locator` at `index` in document order, counting from `0`.
 * A negative `index` counts from the end, so `-1` is the last. It matches
 * nothing when there are too few matches.
 *
 * **Example** (The second row's button)
 *
 * ```ts import.meta.vitest
 * import { Locator } from "@effect/ui/testing"
 *
 * const tree = {
 *   tag: "ul",
 *   children: ["a", "b", "c"].map((id) => ({ tag: "li", attrs: { "data-testid": id } }))
 * }
 *
 * Locator.get(tree, Locator.tag("li").pipe(Locator.nth(1))).attrs?.["data-testid"] // => "b"
 * Locator.get(tree, Locator.nth(Locator.tag("li"), -1)).attrs?.["data-testid"] // => "c"
 * Locator.query(tree, Locator.tag("li").pipe(Locator.nth(3))) // => undefined
 * ```
 *
 * @stability experimental
 * @category locators
 * @since 0.1.0
 */
export const nth: {
  (index: number): (self: Locator) => Locator
  (self: Locator, index: number): Locator
} = dual(
  2,
  (self: Locator, index: number): Locator =>
    make(`${self.description} (nth ${index})`, (root) => {
      const found = self.all(root).at(index)
      return found === undefined ? [] : [found]
    })
)

/**
 * The first match of `locator` in document order, or nothing when it has
 * none.
 *
 * @stability experimental
 * @category locators
 * @since 0.1.0
 */
export const first = (self: Locator): Locator =>
  make(`${self.description} (first)`, (root) => self.all(root).slice(0, 1))

/**
 * The last match of `locator` in document order, or nothing when it has
 * none.
 *
 * @stability experimental
 * @category locators
 * @since 0.1.0
 */
export const last = (self: Locator): Locator =>
  make(`${self.description} (last)`, (root) => self.all(root).slice(-1))

/**
 * Every match, in document order.
 *
 * @stability experimental
 * @category queries
 * @since 0.1.0
 */
export const all = <N extends Node>(
  root: N,
  locator: Locator
): ReadonlyArray<N> => locator.all(root)

/**
 * The one match, or `undefined`. Throws when there are several.
 *
 * @stability experimental
 * @category queries
 * @since 0.1.0
 */
export const query = <N extends Node>(
  root: N,
  locator: Locator
): N | undefined => {
  const found = locator.all(root)
  if (found.length > 1) {
    throw new Error(
      `Locator: ${found.length} elements match ${locator.description}`
    )
  }
  return found[0]
}

/**
 * The one match. Throws when there's none or several.
 *
 * @stability experimental
 * @category queries
 * @since 0.1.0
 */
export const get = <N extends Node>(root: N, locator: Locator): N => {
  const found = query(root, locator)
  if (found === undefined) {
    throw new Error(`Locator: nothing matches ${locator.description}`)
  }
  return found
}

/**
 * A node that can receive events, as `TestHost`'s nodes can.
 *
 * @stability experimental
 * @category models
 * @since 0.1.0
 */
export interface Firable extends Node {
  readonly fire: (event: string, payload: unknown) => void
}

/**
 * Sends `event` with `payload` to `node`. The innermost element with a
 * handler for it, `node` or an ancestor, gets it.
 *
 * **Details**
 *
 * Payloads are plain data shaped by the vocabulary, such as `{ value }` for
 * `input`. A scene's view value has no host, so scene tests use the
 * `fire` and `click` steps of `Scene.Steps` instead.
 *
 * @stability experimental
 * @category events
 * @since 0.1.0
 */
export const fire = (
  node: Firable,
  event: string,
  payload: unknown = {}
): void => node.fire(event, payload)
