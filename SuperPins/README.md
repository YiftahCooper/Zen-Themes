# SuperPins

Fit more pinned tabs in Zen’s sidebar, keep titles inside folders and scroll
a long list of pins without losing sight of your other tabs.

## Turn pinned tabs into an icon grid

The four shortcuts at the top are **Essentials** (tabs you can use across
Spaces). Below the Space name are six pinned tabs that belong to this Space.
The **Weekend trips** folder still shows each tab’s title.

![Four Essentials, two rows of three pinned icons and three named tabs in Weekend trips](https://raw.githubusercontent.com/YiftahCooper/Zen-Themes/main/SuperPins/images/grid.png)

To get this layout, open **Settings → More settings → Sine Mods** and
click the gear on **SuperPins**.

1. Under **Pinned Tabs**, turn on **Show Pinned Tabs as an Icon Grid** and
   **Keep Titles in Folders**.
2. Turn on **Limit Icons per Row in the Grid** and set **Maximum Pinned Tabs
   per Row** to **3**. Turn on **Stretch Icons to Fill Each Row**.
3. Under **Essentials**, set **Width of Each Essential** to **Thin**. Turn on
   **Limit Essentials per Row** and set **Maximum Essentials per Row** to **4**.
4. Under **Borders and Backgrounds**, turn on **Add a Background to Each Pinned Tab**.

Click an icon to select the tab. The speaker in the corner controls sound.
Right-click to close or rename a pin. It gets a full row while you edit its
name. If you use [Better Zen Folders](https://github.com/YiftahCooper/Zen-Mods/tree/main/better-zen-folders),
its saved-address button appears on full-width rows.

## Hide the Clear button

**Clear** is Zen’s button for closing unpinned tabs in the current Space.
It appears on the divider when you point at the sidebar.

| Clear and divider                                       | Divider only                                     | Both hidden                                                   |
| ------------------------------------------------------- | ------------------------------------------------ | ------------------------------------------------------------- |
| ![Clear at the right end of the line](images/clear.png) | ![A line without Clear](images/divider-only.png) | ![New Tab directly below the last pin](images/no-divider.png) |

Open **SuperPins → Divider and Clear** at the top of the settings.

![The divider set to Never with the bottom switch off, hiding the whole row](images/divider-settings.png)

- **Hide both.** Set **Show Divider Above Unpinned Tabs** to **Never** and
  leave **Show It at the Bottom Instead** off.
- **Keep just the line.** Leave the divider visible and turn off **Show Clear
  on the Divider**. This changes Zen’s own `zen.view.show-clear-tabs-button`
  setting. It stays off even if you disable SuperPins.
- **Move the line to the bottom.** Choose **Never** and turn on **Show It at
  the Bottom Instead**. The Clear switch works there too.

**Zen Default** lets Zen decide when the line appears. **With Pinned Tabs**
shows it above the unpinned tabs only when the Space has pins or folders.
**With Pins or Essentials** also counts Essentials. The bottom switch applies
whenever either choice would hide the line.

## Scroll pins and ordinary tabs separately

Turn on **Scrolling and Startup → Scroll Pins Separately**. When a folder grows
taller than the sidebar, point at the pins to scroll them. Point at the
ordinary tabs below to scroll those instead. You can still use the wheel
if you turn on **Hide the Sidebar Scrollbar**.

**Ctrl+Tab** brings the selected tab into view, even inside a closed folder.
If closing a tab takes you back to a distant pin, the list scrolls smoothly
unless you use reduced motion.

## Other settings

The Clear switch starts on. Other switches start off except where noted. Settings you’ve already changed
in Zen or another version of SuperPins keep their values.

### Essentials and pins

- **Position in the Sidebar** starts at **Top**. Choose **Bottom** to keep
  Essentials below your tabs. You can drag ordinary tabs to reorder them
  in either layout.
- You can match the height of Essentials to pins, stretch short rows, make
  corners squarer or choose a transparent background for idle tabs.
- **Width and gap** both start at **Normal**. Choose **Thin** or **Wide**
  to fit more or fewer Essentials in a row. Pick **Small** or **Big** for the
  gap. The pin grid can use the same width and gap.
- **Row limits** start off. Each number starts at **1**. Enter a whole number
  for each limit you enable. Narrow sidebars fit fewer icons. A collapsed
  sidebar shows one per row.
- **Borders and backgrounds** follow Zen until you change them. You can add
  borders around Essentials, pins and ordinary tabs separately. For a selected
  pin, turn on the custom background and enter a colour such as `#4677a1`.
- **Hover animations** for pins and Essentials have separate switches. Each
  duration starts at `100ms` (one tenth of a second).

### Sidebar and startup

- **Show the Space Name and Menu** starts on. Centre the name, move it to the top
  or bottom, or hide it. You can also arrange buttons added to the tabs
  toolbar in rows above the tabs.
- **Sizes** start at Zen’s defaults. Adjust the pin height, tab icons,
  workspace icons and the current workspace’s icon separately.
- **Unloaded tabs** (pages that aren’t in memory) start without extra marking.
  Dim their icons, text or both, or put a line through the title.
- **Load Pinned Tabs When Selected** follows Zen’s existing startup
  setting. It was on in a fresh Zen 1.26b profile. Changes take effect the
  next time Zen starts.

SuperPins 1.7.8 was tested with Sine on Zen 1.26b in fresh Linux profiles.

## Install

Use the [Zen Mods installation guide](https://github.com/YiftahCooper/Zen-Mods#installation)
with this folder URL. Turn on **Enable installing JS from unofficial sources**
in Sine. This fork shares the original SuperPins ID, so use only one copy.

```text
https://github.com/YiftahCooper/Zen-Themes/tree/main/SuperPins
```

## Credits and licence

Based on [SuperPins by CosmoCreeper](https://github.com/CosmoCreeper/Zen-Themes/tree/main/SuperPins),
with thanks to [JLBlk](https://github.com/JLBlk) and [gabry-ts](https://github.com/gabry-ts).
[Licence](../LICENSE) · [Testing and rollback](SCROLLING-VERIFICATION.md)
