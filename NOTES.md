# Week 4 notes: what shadcn/ui handled that my versions missed

Muhammad Taleeb Raza
Card codes: FE-03 (components), FE-05 (page)

## What I built and what I compared

- Hand-built, no component library: `playground/src/components/ModalDialog.tsx`, `Tabs.tsx`, `Disclosure.tsx`, with plain CSS in `playground/src/styles/playground.css`.
- Generated with the shadcn CLI (`npx shadcn@latest add dialog tabs`): `playground/src/components/ui/dialog.tsx`, `tabs.tsx`, `button.tsx`. I did not edit these files.
- shadcn sits on Radix primitives (the `radix-ui` package, v1.9.1). I read the generated files first, then followed them into the Radix source that shadcn installed in `playground/node_modules/@radix-ui/` to see what actually does the work.

Line numbers for Radix files refer to the package source after `npm install` in `playground/`. Line numbers for my files refer to the last commit.

Short version: my three components do everything the assignment asks for by keyboard (tests and a browser pass below). But shadcn/Radix handles several edge cases I did not, and the biggest ones are scroll locking, hiding the rest of the page from assistive tech, nested dialogs, and parts of the roving-focus logic.

## Gaps: what shadcn handled that I missed

### 1. Scroll locking: I set `overflow: hidden`; shadcn uses `RemoveScroll`

My version:

- `ModalDialog.tsx:64-65` saves `document.body.style.overflow` and sets it to `'hidden'`; `ModalDialog.tsx:108` restores it on close.

shadcn's version:

- `ui/dialog.tsx:58-60` renders `DialogOverlay`, which is `DialogPrimitive.Overlay` (`ui/dialog.tsx:39-46`).
- Radix wraps that overlay in `<RemoveScroll allowPinchZoom shards={...}>` (`react-dialog/src/dialog.tsx:261-276`).

What `RemoveScroll` adds that I do not have:

- **Scrollbar compensation.** When the page scrollbar disappears, `RemoveScroll` adds padding so the layout does not jump sideways. My browser pass showed how it locks scroll: `body[data-scroll-locked="1"]` plus a computed `overflow: hidden` from an injected stylesheet, not from `body.style`.
- **Shards.** Scrollable portalled children stay scrollable while the body is locked.
- **Pinch zoom stays allowed** on touch devices.

What goes wrong in mine: on a desktop with a classic (non-overlay) scrollbar, opening my dialog shifts the whole page right by the scrollbar width. On the demo page in Chromium, adding `scrollbar-gutter: stable` on `html` would hide it, but I have not done that.

### 2. Hiding the page from assistive tech: I hide `#root`; shadcn hides every sibling with `hideOthers`

My version:

- `ModalDialog.tsx:61-63` sets `aria-hidden="true"` on the single `#root` element; `ModalDialog.tsx:110-111` restores the previous value.

shadcn's version:

- `DialogContentModal` calls `hideOthers(new Set([content, ...portalledElements]), ownerDocument.body)` (`react-dialog/src/dialog.tsx:336-346`). It walks the body and hides every element except the dialog content and the portals created inside it, and it keeps a subscription so portals added later stay visible to assistive tech (`react-dialog/src/dialog.tsx:347-355`).
- Radix does not set `aria-modal="true"`. The comment at `react-dialog/src/dialog.tsx:332-333` says hiding the others is the "better supported equivalent".

The gap in mine: anything rendered at body level outside `#root` (a toast container, a second portal, a future third-party widget) stays exposed to screen readers while my dialog is open. My approach is also all-or-nothing: if the dialog were ever rendered inside `#root` instead of being portalled, I would hide the dialog itself. Radix keeps working in both cases.

### 3. Nested dialogs and Escape during IME composition

My version:

- `ModalDialog.tsx:71-106` adds one `document` keydown listener per open dialog, closes it on `Escape` (`ModalDialog.tsx:72-76`), and has no idea whether another dialog is above it.

shadcn's version:

- `DismissableLayer` keeps a set of open layers, computes which one is on top (`react-dismissable-layer/src/dismissable-layer.tsx:186`) and only the top layer handles keydown (`dismissable-layer.tsx:219-225`).
- Its Escape handler returns early during IME composition: `if (event.isComposing || event.keyCode === 229) return` (`dismissable-layer.tsx:207`).

The gap in mine:

- If two of my dialogs were open at the same time, one Escape press would close both.
- If a user presses Escape to cancel an IME composition (for example in a text field inside my dialog), my dialog closes. Radix leaves it open. I did not build stacked dialogs or IME handling, and none of my tests cover either case.

### 4. Focus handling details: first focus, restore timing, outside interaction

My version:

- First focus: first element matching my selector (`ModalDialog.tsx:68-69`, selector at `ModalDialog.tsx:4-15`). Links are included.
- Focus restore: a `useEffect` that runs when `open` turns false and calls `triggerRef.current?.focus()` (`ModalDialog.tsx:117-125`).
- Outside click: closes only when a primary-button press starts and ends on the overlay (`ModalDialog.tsx:127-135`).

shadcn's version (through `FocusScope` and `DismissableLayer`):

- **First focus skips links.** `FocusScope` calls `focusFirst(removeLinks(getTabbableCandidates(container)), { select: true })` (`react-focus-scope/src/focus-scope.tsx:289`), and `removeLinks` filters out every `<a>` (`focus-scope.tsx:646-648`). In my demo the first control is the close button, so this does not show. If a dialog's first control were a link (for example a "Read the policy" link before the buttons), Radix would skip it and land on the next control; mine lands on the link.
- **Restore is deferred and trap release is tied to `open`.** Radix restores focus in a `setTimeout(..., 0)` after unmount (`focus-scope.tsx:339-344`), and the modal dialog overrides that to call `triggerRef.current?.focus()` (`react-dialog/src/dialog.tsx:366-369`). It sets `trapFocus={context.open}` (`react-dialog/src/dialog.tsx:364`) so focus is released before the element leaves the DOM. Mine restores synchronously in an effect. That works today because my dialog unmounts at once. If I added an exit animation (content stays mounted while it fades out), my focus would jump back to the trigger while the dialog is still on screen, and my Tab trap would still be active during the animation.
- **Background is not click-blocked by the pointer system.** Radix sets `disableOutsidePointerEvents={context.open}` (`react-dialog/src/dialog.tsx:365`, applied in `dismissable-layer.tsx:229-252`), so nothing behind the dialog can be clicked. Mine relies on the fixed overlay covering the page. It does in my demo, but if a dialog were not full-screen or the overlay had a hole, background controls would still take pointer events.
- **Focus-outside does not dismiss.** Radix prevents `onFocusOutside` from closing a modal dialog (`react-dialog/src/dialog.tsx:381-382`). Mine does not listen to focus outside at all, so this is fine for now, but it is another thing Radix covers.
- **Right-click and Ctrl+click on the outside layer** are ignored on purpose so a context menu can open (`react-dialog/src/dialog.tsx:370-377`). I added the same rule for the overlay in mine (`ModalDialog.tsx:129`).

### 5. Tabs: my roving tabindex is fixed to horizontal, left-to-right, automatic activation

My version (`Tabs.tsx:43-68`):

- Handles `ArrowRight`, `ArrowLeft`, `Home`, `End` only.
- Always horizontal, always left-to-right, no disabled tabs, `loop` always on, activation always automatic (focus and select happen together).
- Moves focus synchronously in the key handler (`Tabs.tsx:38-41`).

shadcn's version (through `RovingFocusGroup` and `Tabs`):

- **Modifier keys are ignored.** `if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return` (`react-roving-focus/src/roving-focus-group.tsx:318`). In mine, `Ctrl+ArrowRight` acts like a plain `ArrowRight` and changes the tab.
- **RTL support.** `getDirectionAwareKey` swaps Left and Right when `dir="rtl"` (`roving-focus-group.tsx:364`). Mine always treats ArrowLeft as previous.
- **Orientation.** `getFocusIntent` ignores ArrowUp / ArrowDown for a horizontal list and ArrowLeft / ArrowRight for a vertical one (`roving-focus-group.tsx:369-378`). Radix Tabs supports `orientation` and sets `aria-orientation` on the tab list (`react-tabs/src/tabs.tsx:139-140`). Mine hard-codes horizontal (`Tabs.tsx:71`).
- **Disabled tabs** are skipped as focus candidates (`react-tabs/src/tabs.tsx:178`), and **`loop={false}`** stops the wrap (`react-tabs/src/tabs.tsx:128`, `roving-focus-group.tsx:327-329`). Mine has neither option.
- **Manual activation** is available with `activationMode="manual"` (`react-tabs/src/tabs.tsx:81` and `221-223`), where arrows only move focus and Enter or Space selects. Mine is automatic only.
- **Focus timing.** Radix moves roving focus inside `setTimeout(() => focusFirst(candidateNodes))` (`roving-focus-group.tsx:336`). I only noticed this in the browser pass: my Playwright script read `document.activeElement` right after pressing an arrow key, and it raced on the shadcn tabs until I added an 80 ms wait. My tabs move focus synchronously, so they did not need the wait.

### 6. No `data-*` state hooks, and no exit animation

My version:

- The dialog unmounts the moment `open` turns false (`ModalDialog.tsx:150`), so there is no closing state.
- Tabs show selection only through a class name (`Tabs.tsx:88`, `hand-tabs__tab--selected`) and `aria-selected`.
- None of my components set `data-state`, `data-slot` or `data-orientation`.

shadcn's version:

- `DialogContent` gets `role="dialog"`, `data-state="open"` / `"closed"`, `aria-labelledby` only when a `DialogTitle` is present, and joins several description ids into `aria-describedby` (`react-dialog/src/dialog.tsx:515-523`). shadcn's wrappers add `data-slot` to every part (`ui/dialog.tsx:40, 62`; `ui/tabs.tsx:13-14, 47, 61, 80`).
- `TabsTrigger` sets `data-state="active" | "inactive"` (`react-tabs/src/tabs.tsx:180-181`). `TabsContent` sets `data-state`, `aria-labelledby`, `hidden` and `tabIndex={0}` (`react-tabs/src/tabs.tsx:264-281`).
- The open and close animations in `ui/dialog.tsx:42` and `ui/dialog.tsx:64` are driven by the `data-open:` and `data-closed:` variants (defined in `node_modules/shadcn/dist/tailwind.css:28-40`), which key off Radix's state attributes.

The gap in mine: I cannot style the open or closed state from CSS, and I cannot animate a close, because the element is gone. I would have to add `data-state` and a presence wrapper first.

## Where my versions do something shadcn's generated code does not

1. **`prefers-reduced-motion`.** `playground.css:516-528` turns off my modal's open animation and the button transitions when the user asks for reduced motion. The shadcn dialog animates with `data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out ...` (`ui/dialog.tsx:64`) and the overlay does the same (`ui/dialog.tsx:42`). Neither `tw-animate-css` nor the shadcn stylesheet turns those off for reduced motion; the only reduced-motion rules I found in `shadcn/dist/tailwind.css` (lines 587 and 631) are for the shimmer utilities. If you use the shadcn dialog, add a `motion-reduce:animate-none` class or a media query yourself.
2. **`aria-modal="true"`.** I set it (`ModalDialog.tsx:160`). Radix leaves it off and relies on `hideOthers` instead (see gap 2). Neither is wrong; mine states modality explicitly, Radix hides the siblings.
3. **Focus outline.** My controls get a 3px solid terracotta outline with 2px offset (`playground.css:164-173`). The generated shadcn button and tab trigger use `focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50` (`ui/button.tsx:7`, `ui/tabs.tsx:63`). With `--ring` set to `#B8532C`, a 50%-opacity ring on white paper is low contrast, and the 1px border does most of the visible work. I left the generated files untouched, so this is a thing to fix in the shadcn side if I keep using it.
4. **Tabs props are narrow on purpose.** My `Tabs` takes `label`, `items` and `defaultTabId` only (`Tabs.tsx:12-19`). The shadcn wrapper forwards the full Radix prop surface, which is typed too, but it is a much bigger API than this page needs.

## Testing notes

### Automated keyboard tests (jsdom)

`cd playground && npm test` — Vitest 5, Testing Library, user-event, jsdom:

- `ModalDialog.test.tsx`: 8 tests
- `Tabs.test.tsx`: 5 tests
- `Disclosure.test.tsx`: 5 tests
- Total: 18 passed.

They cover the keyboard contract: Tab order, Escape to close, the focus trap and focus return for the dialog, arrows / Home / End with wrap, roving tabindex, Enter and Space for the disclosure button, and `aria-expanded` / `aria-controls` / `aria-labelledby` wiring.

### Real browser pass (headless Chromium, Playwright)

I ran the production build with `npm run preview` and drove it in headless Chromium with keyboard input only (`Tab`, `Shift+Tab`, `Enter`, `Space`, `Escape`, arrow keys, `Home`, `End`, plus `PageDown` and a mouse wheel only to try to scroll the locked page). Result: **47 of 47 checks passed**, no console errors.

What the browser pass confirmed that the jsdom tests cannot see:

- **Focus outlines are real:** the trigger and the selected tab have a computed `3px solid rgb(184, 83, 44)` outline (`outline-offset: 2px`) after keyboard focus.
- **Scroll lock works in a real layout:** with the dialog open, `PageDown` and a wheel scroll of 400px did not change `window.scrollY`, and after close the body overflow was restored. The page behind was scrollable before and after.
- **Focus stays inside with the real browser's focus order** for 4 wrap-around Tabs and for the shadcn dialog as well.
- **`#root` is `aria-hidden="true"` while open** and the attribute is removed on close.
- **Radix differences I could see directly:** the shadcn dialog had `data-state="open"`, no inline body style, and instead `body[data-scroll-locked="1"]` with computed `overflow: hidden` (this is gap 1 in practice). Its roving focus needed a short wait before `document.activeElement` settled (gap 5).

Two checks failed on the first browser run and both were bugs in my test script, not in the components: I checked `body.style.overflow` for the shadcn dialog (Radix uses `data-scroll-locked` and a stylesheet), and I pressed `ArrowLeft` once from "Express" expecting "Pickup" when the wrap needs two presses. I fixed the script and re-ran; the components did not change.

The browser script is not in this repo. The cloud machine had no browser libraries and no fonts, so it needed locally unpacked system libraries, a font and a custom `fonts.conf` before Chromium would start. On a normal machine `npx playwright install chromium` is enough if you want to rerun the same checks from `pass.mjs`.

### What neither pass covers

- Screen readers (NVDA, JAWS, VoiceOver) and real assistive-tech output. I checked the attributes and names that screen readers use, not how they announce them.
- Windows High Contrast / forced-colors mode.
- Touch and screen magnification.
- The exit path of the shadcn dialog animation (there is no exit animation in my dialog).
- DOM behaviour with two of my dialogs open at once (the code does not support it; see gap 3).

## If I kept working on this

1. Lock scroll like `RemoveScroll`: `scrollbar-gutter: stable` or scrollbar-width padding, or use the package.
2. Hide all body siblings and keep a portal registry instead of hiding only `#root`.
3. Keep a stack of open dialogs, and ignore Escape while an IME composition is active.
4. Add `data-state`, keep the dialog mounted through a short exit transition, and release the Tab trap when it starts closing.
5. Add `dir`, `orientation`, disabled tabs and manual activation to my `Tabs` if it needs to be a general component.
