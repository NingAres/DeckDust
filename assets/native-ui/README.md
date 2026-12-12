# Hearthstone UI reference assets

Current collection UI: Druid, Death Knight, Priest and Neutral use SVG silhouettes extracted from the owner's explicitly identified reference positions 3, 1, 7 and 12. See `extracted-class-symbols/README.md` for the source, crop coordinates and mapping. No newly generated artwork is used for these replacements.

The eight other class marks use monochrome artwork from [HearthSim/hs-icons](https://github.com/HearthSim/hs-icons), with its CC0 license and source README kept in `hearthsim-class-icons/`. CSS builds the surrounding controls. `extracted/set-book-emblem.png` and the mana crystals in `../mana-crystals/` came from the owner-supplied collection screenshot. Unused reference crops, duplicate icon sets and extraction intermediates were removed on 2026-10-27. Derived Hearthstone artwork remains subject to Blizzard's terms.

## Set picker watermarks

The 47 set and format SVGs in `set-icons/` other than `EXPERT1.svg` come from Blizzard's [Hearthstone Card Library](https://hearthstone.blizzard.com/en-us/cards) on 2026-12-12. Source field is `config.sets[].cards_theming.card_set_icon.url`. Filenames follow Deck Dust set IDs plus STANDARD and WILD. Non-rendering Illustrator metadata and trailing whitespace were removed. The graphics belong to Blizzard Entertainment and its licensors and are outside the code license. See [Third Party Notices](../../THIRD_PARTY_NOTICES.md).

`EXPERT1.svg` is [Set_Classic.svg](https://github.com/HearthSim/hs-icons/blob/master/SVG/Set_Classic.svg) from HearthSim/hs-icons, covered by the [CC0 license](hearthsim-class-icons/LICENSE) already in this directory. The picker reuses the collection book, wood and parchment textures, class emblems and pack artwork from their existing asset directories.
