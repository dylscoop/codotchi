# Dog Sprite Design

**Grid:** 573 x 550 imported image grid
**Renderer:** imported sprite grid
**Version updated:** v2.6.0

---

## Colour Legend

| Index | Colour | Usage |
|-------|--------|-------|
| 1 | `#f2994a` | Shiba orange body, ears, legs, curled tail |
| 2 | `#f2eadf` | Cream muzzle, ear, chest, and belly markings |
| 3 | `#5b2f1f` | Dark eye/facial detail and senior age spots |

---

## Source

The `dog` sprite is imported from `downloaded_sprites/shiba-masked.png`, an
edge-masked PNG derived from `downloaded_sprites/shiba.jpg`. The specified WebP
source, `downloaded_sprites/shiba-inu-cute-dog-pixel-260nw-2004636437.webp`,
could not be transcoded locally because no WebP-capable converter was installed.
The preprocessing removes only near-white background connected to the image
edges, preserving the Shiba's white chest/front fur before running
`scripts/import_sprite.js`. The `shiba` character code maps to this `dog`
sprite type and defaults the pet name to Shibagotchi.

### Stage art (bulk pipeline, `sprites/dog/`)

| Stage | Art | Notes |
|-------|-----|-------|
| teen | Borzoi (`borzoi.png`) | Source faces right, so `"flip": ["teen"]` mirrors this stage only. `flip: true` would mirror every stage. Cropped to its alpha ≥ 128 bbox so the feet sit on the floor. |
| adult | Kelpie (`Scout.png`) | Faces left as drawn. |
| senior | German shepherd (`agnes1.png`) | Cropped to its alpha ≥ 128 bbox so the feet sit on the floor. The source is about half the adult's resolution, so `stageScale.senior: 2.16` gives it the adult's pixel budget and makes it about 5% taller than the adult. The source was drawn mid-trot with three paws in the air; v2.42.1 stretched those three lower legs down (existing rows resampled, no new pixels) so all four paws stand on the floor. |

The teen and senior legs are set by hand in `sprite.json` (`legs`) as diagonal
pairs. Auto-detection merges the borzoi's back legs and can't find the
German shepherd's mid-stride legs.

The teen, adult and senior are painted art, so `"colors": 24` draws each of
them with 24 colours (indices 1–3, then 6+ from `byStage.<stage>.extra`)
instead of the usual 3, keeping the fur shading. The baby and child are still
3-colour pixel art.

---

## Iconic Cues

1. Pointed Shiba ears.
2. Cream muzzle/chest/belly markings.
3. Curled tail connected to the rump.

---

## Checklist

- [x] Feet appear near the bottom of the imported image grid.
- [x] Body connects directly into the leg pixels in the source image.
- [x] All five stages have leg/foot pixels.
- [x] Senior is adult plus index-3 age spots only.
- [x] Tail is connected to the body in every stage.
- [x] Baby and child are proportional shrinks of adult.
