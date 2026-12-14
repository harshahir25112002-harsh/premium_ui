# Premium UI

Premium theme and UI customisation for **Frappe / ERPNext v16** (this branch is locked to v16: `frappe >=16,<17`).

## Features
| Feature | Where |
|---|---|
| 10 standard themes (light + dark) and unlimited custom themes | User menu → **Premium Theme**, **UI Theme** list |
| Button styles: Solid, Soft, Outline, Gradient, Pill, Flat, 3D | per theme |
| Form styles: Cards, Clean, Classic | per theme |
| Corner radius, shadow, font, density (Comfortable / Compact / Spacious) | per theme / per user |
| Advanced list view (card container, hover, polished pills) | all List views |
| Grid (card) view with List / Grid toggle, remembered per DocType | grid icon in the list toolbar |
| App Launcher (all apps & workspaces, searchable) | User menu → **App Launcher** |
| Sticky Notes (private, colour-coded, can be linked to a document) | User menu → **My Notes** |
| Language switcher, RTL handled automatically | User menu → **Language** |
| Theme Studio: live preview, save, export / import JSON | `/app/theme-studio` (System Manager) |
| Admin: default theme, allow user choice, lock theme for everyone | **Premium UI Settings** |

Every feature has its own switch in **Premium UI Settings → Features**.

## Safety
- No other app is modified; only Frappe CSS variables, Frappe hooks and `pui-` classes are used.
- Grid view restyles Frappe's own list rows: selection, bulk actions, filters, sorting and paging stay Frappe's.
- Master switch in Premium UI Settings. `?pui_safe=1` on any desk URL loads plain Frappe in that tab (`?pui_safe=0` to leave).
- Uninstalling removes the user-menu items and returns the desk to stock Frappe.

## Install
```bash
bench get-app <repo> --branch version-16
bench --site <site> install-app premium_ui
bench build --app premium_ui   # needs Node 24+
```
