# Design system C2

Used by `prototypes/C2`. It is design system C (`../C/design-system.md`) with the changes below. The values are in `tokens.css` beside this file, a copy of the one the prototype loads. Every state can be seen in `prototypes/C2/states.html`.

1. **Light first, dark beside it.** Typeface Geist, even figures in every column.
2. **One state colour, pink.** What is chosen is a filled pink box with white text: the tool in the hand, Plan / 3D / Both, the level, a pressed choice. What is only shown has a pale pink ground. Everything else is grey. Pink never means "wrong".
3. **Row 1:** brand, project, twelve tabs, undo and redo, view, issues, settings. **Row 2:** all tools of the tab, over the full width, in named groups.
4. **Planned tools** stand in their group, grey, and cannot be pressed. When room is short they lose their word first, then go behind the arrow of the group, which says how many there are.
5. **Open headings** are filled bars that stay in sight while their content scrolls; closed ones are faint.
6. **Nothing that opens moves the drawing.** A view that was zoomed by hand keeps its scale through a proposal, a change of view and a resize. There is room above the plot for the strip of a tool.
7. **The drawing:** grid squares of 1, 2, 5, 10, 50 m, or 1, 5, 10, 50, 100 feet, after the zoom. Capitals of 2.5, 3.5, 5 or 7 mm. Plot sides are squares, grid marks are circles. A name that has no room gives way to a number.
8. **A proposal** is dashes and slanted lines over what stands, never colour alone. First what would break, then Keep, then the figures. The keyboard is never placed on Keep.
9. **What would be lost is said** before Keep, and again after: rooms on floors that go, and the grid.
10. **A value:** Enter or leaving the field applies it, Esc brings the value before back.
