# SuperPins

Fit more tabs in Zen’s sidebar and choose what stays in sight while you scroll.
Version 1.7.6 of this fork keeps the SuperPins settings and adds fixes for Zen 1.26b.

## Try it

**Essentials** are the shortcuts at the top of the sidebar. **Pinned tabs**
belong to a workspace. In this example four Essentials sit above the workspace
name, six pins share two rows, and tabs inside a folder still have titles.

![Four Essentials above Space, two rows of three pinned icons and a Weekend trips folder with three titled tabs](https://raw.githubusercontent.com/YiftahCooper/Zen-Themes/main/SuperPins/images/grid.png)

To get this layout, turn on **Show pinned tabs as an icon grid** and **Keep tab
titles inside folders**. Choose Thin Essentials and limit them to four per row.
Limit pins to three per row, stretch them to fill each row and turn on their
background. For a long folder, turn on **Keep pinned tabs at the top when scrolling**. Scroll over the
pins or over ordinary tabs to move just that list. Ctrl+Tab brings the chosen
tab into view, even inside a closed folder. If closing a tab takes you back
to a distant pin, the list scrolls smoothly unless Reduced Motion is on.

## Install

In **Settings → More settings → Sine Mods**, open the gear by the install box.
Turn on **Enable installing JS from unofficial sources** for this install.
Paste this folder URL and choose **Install**.

```text
https://github.com/YiftahCooper/Zen-Themes/tree/main/SuperPins
```

Use the gear on the SuperPins card to change settings. If you already have
SuperPins, use just one copy. This fork shares the original mod’s ID.
[More about installing with Sine](https://github.com/YiftahCooper/Zen-Mods#installation).

## Settings

New switches start off unless noted. Settings you already changed in Zen or in
another version of SuperPins keep their current values.

- **Essentials** start at the top with Normal width and gap. Choose Thin or Wide
  to change how soon they wrap. Move them to the bottom, match the pin height,
  stretch a short row, use less rounded corners or make idle backgrounds clear.
- **Pinned tabs** start as rows with titles. The icon grid can use the Essentials
  width and gap, stretch short rows and keep titles in folders. Click a tile to
  select it. The speaker in the corner controls sound. Use the right-click menu
  to close or rename a pin. A pin gets a full row while you edit its name.
  Better Zen Folders’ saved-address button stays on full-width rows.
- **Column limits** are separate for Essentials and the pin grid. Turn a limit
  on and enter a whole number (initially 1). Narrow spaces fit fewer icons.
  A collapsed sidebar shows one per row.
- **Color and size** follow Zen until changed. Adjust pin height, tab icons,
  workspace icons and the current workspace icon separately. Add borders to any
  of the three lists, shade pins, or give the selected pin a CSS color such as
  `#4677a1`. Pins and Essentials have separate hover animations, each set to
  `100ms` when enabled.
- **Workspace and scrolling** keep Zen’s workspace label visible by default.
  Center it, move it to the top or bottom, or hide it. You can scroll pins
  separately, hide scrollbars and arrange buttons added to the tabs toolbar in
  rows. If a grid fills the available space, scroll inside it.
- **Divider and Clear** follow Zen by default. Show them above ordinary tabs
  only when you have pins, when you have pins or Essentials, or never. A
  separate switch puts them at the bottom when they would be hidden.
  **Clear** closes ordinary tabs in the workspace.
- **Unloaded tabs** can have a line through their titles, dimmer icons, dimmer
  text or both. Loading pinned tabs only when selected uses Zen’s existing
  session restore setting and affects the next startup.

Tested in disposable Linux profiles on Zen 1.26b with Sine. The JavaScript is
needed for scrolling and grid changes. [Checks and rollback](SCROLLING-VERIFICATION.md).

Based on [SuperPins by CosmoCreeper](https://github.com/CosmoCreeper/Zen-Themes/tree/main/SuperPins),
with thanks to [JLBlk](https://github.com/JLBlk) and [gabry-ts](https://github.com/gabry-ts).
