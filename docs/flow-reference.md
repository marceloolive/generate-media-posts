# Google Flow: interface reference

Research for the visual redesign of Estúdio de Conteúdo. Sources: Google's Flow help center and the February 2026 Flow update post. Anything marked **Not documented** was not stated in any source we could read. Do not treat it as fact; it is a design decision for us.

## What is documented

**Structure**
- Left side: a media-type filter (All media, Images, Videos, Characters, Scenes, Uploads).
- Top: a search bar with a Filters control beside it.
- Top right: Add (create collection), Settings, and More (download, delete, share).
- Prompt box with a Generate button and an optional Agent toggle (renames files, groups media into collections, deletes unused assets). Its screen position is not documented.

**Asset grid (the core of the product)**
- Library of generated images and videos, searchable, filterable and sortable.
- Two view modes: Grid (visual tiles) and Batch (generations one after another, with details beside each).
- Settings: grid size, show tile details (type and prompt at the bottom of the tile), sound on hover, clear prompt on submit.
- Tiles reveal a More control on hover (move to trash, download, share, publish).

**Interactions**
- Collections: drag a tile onto another to create one; drag out to a "Move out of collection" target; collections nest like folders.
- Drag assets to organize them or to use them as prompt input.
- "@" in the prompt references assets from the library.
- Lasso selection and drawing on an image for targeted edits in natural language.

## Not documented

Theme (light or dark), palette, typography, tile radius, spacing, sidebar width. Flow is generally described as a simple, chat-like input over a media library, but no source gives visual specs.

## What we take from it

The principle, not the pixels: **the content is the interface.** A dense tile grid of the user's own media, with chrome kept minimal, controls revealed on hover, and one prompt or action bar. This fits our product, where posts and Reels are the visual content.

| Flow pattern | Our equivalent |
|---|---|
| Media-type filter on the left | Rail: Queue, Calendar, Reels, Accounts, Integrations; status filters in the queue |
| Grid and Batch view modes | Grid of posts, and a detail view with caption and decision beside the post |
| Search, filters, grid size | Search and filter by status and format; grid size control |
| Tile details toggle | Show the hook and status under each tile |
| Hover actions on tiles | Approve, reject and schedule on hover |
| Drag to create collections | Drag posts onto calendar days |
| One prompt bar | One generate bar for posts and Reels |

## Design brief for the redesign

- Light and dark themes, with a toggle. Respect the system preference by default and remember the choice.
- Neutral surfaces in both themes, so each niche's post colors stay true. Status colors only on status marks (see design.md).
- Tile-first layouts with minimal borders; actions appear on hover and are always reachable by keyboard and touch.
- Theme through CSS variables in globals.css, with no hard-coded colors in component CSS.
- Keep: Portuguese UI, accessibility, the rail and bottom bar on phones, and the status legend from design.md.
- Open source project: no brand names or assets copied from Google. We take layout principles only.
