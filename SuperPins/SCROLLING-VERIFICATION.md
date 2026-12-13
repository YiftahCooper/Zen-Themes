# Ordinary tabs disappearing below a large pinned folder

With **Scroll Pins Separately** (previously **Keep pinned tabs at the top when scrolling**) enabled, expanding a large
pinned folder could make the ordinary tabs below it impossible to reach.
Collapsing the folder brought them back. The tabs were still there; their
section had been squeezed to zero height.

These screenshots show the same disposable profile and the same 700 × 900
window, scrolled to the bottom of Sports. Only SuperPins is loaded. All 78 tabs
are present in both captures.

| SuperPins 1.7.2                                                                                  | With this fix                                                                                                  |
| ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| ![Sports is expanded, but there is no ordinary-tab area below it](images/tall-folder-before.png) | ![Sports stays expanded and an ordinary tab is visible below the New Tab button](images/tall-folder-after.png) |

The ordinary section measures **0 px before** and **80 px after** at this tab
density. Each section can be scrolled to its last tab. For comparison, here is
[the original version with Sports collapsed](images/tall-folder-collapsed.png),
where the ordinary tabs are visible again.

## What changed

Short pinned sections keep their natural height. When a folder gets too tall,
the pinned section can shrink and scroll, leaving room for the New Tab row and
an ordinary tab below it. The minimum uses Zen's tab dimensions rather than a
fixed share of the sidebar.

CSS alone was not enough in the tested Gecko build. The native arrowscrollbox
has a shadow slot whose minimum height also needs to shrink. A small Sine
module applies that rule at author origin, keeps keyboard-selected and focused
tabs visible, and supports drag scrolling at the pinned section's edges. Zen
still handles selection, grouping and dropping. The module shares its input
listeners with the corresponding New Tab Button repair and removes them when
the last mod using them unloads.

Existing SuperPins settings are preserved. The fix
also respects scrollbar hiding and handles legacy grid layout's important
overflow rule. It changes no saved tabs, titles, folders or preferences. Both
the stylesheet and the script are needed, so Sine must be allowed to run the
included JavaScript.

## Testing

The original failure reproduced on **Zen 1.22.3b / Gecko 156.0.1**. The repair
was checked with SuperPins alone, the corrected New Tab Button alone, and both
stylesheet orders, across three window heights and both sidebar modes: 24
layout cases. Sine unload/reload, preference changes, workspace changes,
cold-start loading and scrollbar hiding were checked separately.

Visible-window checks covered wheel scrolling, New Tab actions and keyboard
navigation. Manual drags successfully reordered tabs in both sections, and
both last tabs could be reached. The automated pointer test did not produce
native drop events even without the mods, so it is not counted as a passing
drag test.

The generated package was then checked in the disposable profile for the
screenshots above. A separate legacy-grid check caught an overflow conflict:
before correcting it, wheel input did not scroll the pinned section; afterward
it scrolled by 292 px, while the ordinary section kept its 80 px viewport. The
first and last tabs in both sections remained reachable.

### Dragging ordinary tabs upward since 1.7.4

Zen only auto-scrolls a drag over its hidden scroll buttons, so dragging tabs
upward stopped at the top of the visible ordinary list; the pointer then
reached the pinned/folder area. Version 1.7.4 also edge-scrolls the ordinary
list: its top and bottom 48 px strips, plus the New Tab row just above it,
scroll it while tabs are dragged. Dropping stays native. Each mod ships the
shared code, and a newer copy takes over an older one.

In disposable headless **Zen 1.24.1b / Gecko 159.0.1** with 80 tabs and the
list scrolled to 1500 px, 600 ms of synthetic `dragover` scrolled the list:

| Mods loaded                     | Middle | Top edge | 40 px in | New Tab row |
| ------------------------------- | ------ | -------- | -------- | ----------- |
| SuperPins 1.7.3 + New Tab 1.0.5 | 0      | 0        | 0        | 0           |
| SuperPins 1.7.4 + New Tab 1.0.6 | 0      | 922      | 176      | 992         |
| SuperPins 1.7.3 + New Tab 1.0.6 | 0      | 929      | 176      | 970         |
| SuperPins 1.7.4 + New Tab 1.0.5 | 0      | 918      | 174      | 985         |

## Checking 1.7.6 on Zen 1.26b

To test keyboard selection, select a tab in a short folder, then one near the
end of a second folder containing 52 tabs. Collapse the first folder and press
Ctrl+Tab. Once its selected tab appears, the whole row must be visible. Repeat
with an open subfolder inside the first folder. Both cases passed in disposable
Linux Zen with SuperPins alone and alongside Better Zen Folders and Even Better
New Tab Button. The older scrolling code checked the row when its height was
still zero.

To test closing a tab, return to the end of the long folder after visiting a pin
above it. Press Ctrl+W with most-recently-used selection enabled. The pin came
back into view smoothly, or immediately with Reduced Motion enabled.

## Checking 1.7.5 on Zen 1.26b

Essentials now scroll within the space left for them. In a short window, the
divider and Clear button, a sticky New Tab button and the workspace name all
need room alongside the two tab lists. A pin grid has another constraint.
Zen slides a column up by giving the first item a negative margin. That
doesn't move a grid. The script uses the timing of that native animation to
fold the grid by height, leaving Zen in charge of the selection. The same
rule applies to the independently scrolling pinned list, which can be much
taller than the window.

Build the two scripts from the repository root and run the input and
lifecycle tests with Bun and Node.

```sh
bun install --frozen-lockfile
bun run build
node --test test-superpins.mjs
```

For the layout test, follow the [Linux Zen setup](https://github.com/YiftahCooper/Zen-Mods/tree/main/development/tools)
in a checkout of Zen-Mods. Point `ZENSHOT_TOOLS` at its `development/tools`
folder and `ZENPROBE_ZEN` at the unpacked Zen 1.26b executable.
The test also uses that checkout's Xvfb and xdotool helpers. Use a
free private display. The example uses the default display of the helper.

```sh
python3 test-superpins-native.py
python3 test-superpins-native.py --folders
```

Use `--capture` on the standalone test to regenerate the README images. Both
tests create a disposable profile with local example pages, move the pointer
over the icons, click them, check heights during folding, resize the window
and reload Sine. The second test enables Better Zen Folders and checks that
clicking the middle of an icon selects the tab and preserves its saved address.
A separate drag test moved a tab into and out of bottom Essentials. Tests
also covered two workspaces with different Essentials, the Clear button and
Even Better New Tab Button 1.0.13.

The SuperPins TypeScript sources pass strict checking. A repository-wide
`tsc --noEmit` also checks the shared build script, which has three existing
errors where `entry.split(sep)[0]` can be undefined.

## Using the fork and rolling back

The mod keeps its existing identity and preferences. Replace the existing
SuperPins package when switching to the fork; do not install a second copy.
Keep the old package and its Sine source entry so they can be restored together.
Tabs and preferences need no migration. Unloading the mod removes its runtime
changes, and restarting also clears them.
