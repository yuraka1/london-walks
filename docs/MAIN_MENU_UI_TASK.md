# Main menu and My family UI changes

**Status:** Owner-requested UI task for Claude. Use the two iPhone screenshots supplied in the 2 January 2027 conversation as visual references.

## 1. Main menu items

Redesign **My family** and **Turn off messages about meeting** as attractive, clearly interactive menu rows or buttons.

- Keep the existing dark navy background and mint accent.
- Make the controls visually consistent with the existing main-menu actions.
- Improve spacing, alignment, touch area and visual hierarchy.
- Preserve their current actions and behaviour.
- Keep the result clean and uncluttered.

## 2. AnyWalks icon at the top of the menu

**Inspect the existing project assets and animation implementation first. There is already an animation/pose in which the AnyWalks character looks down. Reuse that existing downward-looking animation or its final downward-looking frame/state; do not create a new character pose or a replacement animation.**

While the user is on the main menu, the AnyWalks icon/mascot at the top must be static and calm:

- Use the existing downward-looking animation/pose, then hold its downward-looking state while the main menu is displayed.
- It must **not jump, bounce, bob, wobble, pulse or otherwise animate** while the main menu is displayed.
- Do not run the existing animation as a repeating loop on the main menu.
- Keep the existing visual identity and styling. Do not redraw or replace the character.
- Check that it remains visually stable on iPhone-sized screens.

If the existing asset/animation cannot be identified, report the relevant asset or code locations and ask before inventing a replacement.

## 3. My family navigation

The current top-left control says **‹ This walk**, which is misleading when the user is in My family.

- Replace it with a **Home** control using a suitable home icon.
- Tapping it must return directly to the main menu, not to This walk.
- This must work even when a walk is currently active.

## 4. Acceptance criteria

- My family and Turn off messages about meeting are clearly interactive and retain their existing functionality.
- The AnyWalks icon at the top of the main menu uses the existing downward-looking animation/pose and remains motionless in that downward-looking state for the entire time the menu is displayed.
- No jump, bounce, wobble, pulse or other animation occurs on that icon in the main-menu state.
- My family has a clear Home control that always returns to the main menu.
- The layout has no clipping or horizontal overflow on iPhone-sized screens.
- Existing family, invitation, child-control and message-setting behaviour is unchanged.

## 5. Boundaries

- Work on `develop` only.
- UI/navigation scope only. Do not change backend behaviour, database structures, permissions or invitation logic.
- Do not merge, publish or deploy.
- Do not make database changes.
- Report changed files, checks performed and remaining issues.
