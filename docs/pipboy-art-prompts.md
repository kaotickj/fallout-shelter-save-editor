# Pip-Boy artwork production record

Created with the built-in image-generation tool for this project's Pip-Boy presentation update. These are original generated illustrations; no Bethesda game textures or extracted game artwork were used.

Both images are local project assets. Their use does not require a remote image service. The site's normal project license applies to the contributed files to the extent copyright applies. Fallout and Pip-Boy remain trademarks of their respective owners; this project is unofficial.

## Vault technician

- File: `assets/images/vault-technician.webp`
- Native output: 1024 × 1536 PNG with alpha; encoded as lossless WebP at unchanged dimensions (569,682 bytes). Every nontransparent pixel and the complete alpha channel match the PNG exactly. The original PNG is retained in the generation workspace, outside the shipping asset directory.
- Intended use: decorative welcome-panel mascot, with empty alternative text when adjacent text already explains the panel.
- Generation mode: new image, `transparent_background: true`.

### Exact prompt

```text
Use case: stylized-concept
Asset type: transparent PNG illustration for a Fallout-inspired Pip-Boy terminal website.
Primary request: An original cheerful adult vault maintenance technician mascot, full-body standing with one gloved hand giving a thumbs-up, the other resting on a utility belt. 1950s American atomic-age safety instruction manual cartoon. Confident friendly grin, short swept-back hair, practical zip-front coveralls with rolled cuffs, sturdy boots, no writing or insignia.
Style/medium: bold clean phosphor-green line art, beautifully controlled thick outlines, simplified small details, a few solid green shapes, sparse internal green hatching. Clearly readable at 350 pixels tall.
Composition/framing: vertical full body centered with modest clear margin around hands and boots. Isolated single character; no props outside the character, no circle, no scenery.
Color palette: ONLY luminous pale green and medium phosphor green, approximately #8df795 and #54c568. Transparent cutout background with actual alpha, including open spaces between outlines. No black, gray, white, blue, yellow or opaque background.
Lighting/mood: warm optimistic retro-futurism; a legible interface illustration, not a glowing photographic effect.
Constraints: no letters, numbers, text, logo, border, watermark, interface controls or screenshot. Create a polished finished reusable asset.
```

## Wasteland vault

- File: `assets/images/wasteland-vault.webp`
- Native output: 1774 × 887 RGB PNG; encoded as WebP at quality 88 and unchanged dimensions (288,414 bytes). Format conversion only, without compositional or visual editing. The original PNG is retained in the generation workspace, outside the shipping asset directory.
- Intended use: decorative terminal landscape and vault entrance illustration.
- Generation mode: new image, `transparent_background: false`.

### Exact prompt

```text
Use case: stylized-concept
Asset type: wide monochrome background illustration for an immersive Fallout-inspired Pip-Boy save editor.
Primary request: A retro-futuristic underground vault entrance in a rocky wasteland hillside, a large closed gear-shaped steel vault door flanked by a short access gantry and utility pipes, distant ruined radio mast and low mountain ridges. Original clean schematic landscape illustration with 1950s atomic-age industrial design.
Style/medium: engraved green technical line illustration, crisp simplified forms, controlled line weights, subtle sparse hatching. Looks like a convincing phosphor CRT map display. Drawn illustration, not a photograph, not a UI screenshot.
Composition/framing: wide panoramic composition approximately 2:1; vault door and gantry centered; landscape extends gently to both sides. Lower and upper edges quiet, dark, easy to blend into dark terminal background. Bold readable silhouette and few meaningful details.
Color palette: luminous sage green #8df795 and medium green lines over solid very dark forest-black #07140b. No other hues, no white.
Constraints: no labels, no letters, no numbers, no logo, no watermark, no grids, no UI controls, no character. Finished production-quality reusable illustration.
```

