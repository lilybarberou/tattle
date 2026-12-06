# Tattle — vidéo de présentation (Remotion)

Projet isolé : il n'appartient pas au workspace pnpm et ne touche à aucune app.
Le storyboard est dans [STORYBOARD.md](STORYBOARD.md).

```bash
cd motion
npm install
npx remotion studio            # prévisualiser et ajuster
npm run render                 # rend les deux formats dans out/
npm run render:landscape       # 1920×1080 seulement
npm run render:landscape:en    # 1920×1080, en anglais
npm run render:vertical        # 1080×1920 seulement
```

| Composition | Format | Fichier |
|---|---|---|
| `TattlePromo` | 1920×1080, 30 fps, 44,7 s | `out/tattle-promo-16x9.mp4` (`-en.mp4` en anglais) |
| `TattlePromoVertical` | 1080×1920, 30 fps, 44,7 s | `out/tattle-promo-9x16.mp4` |

## Langue

Les deux compositions prennent une prop `lang` : `"fr"` par défaut (le film
d'origine), ou `"en"`. Tous les textes à l'écran sont dans `src/i18n.tsx`. La
version anglaise reprend les mots du widget anglais (`packages/widget/src/i18n.ts`)
et de la landing anglaise (`apps/landing/src/components`), pour que le film et la
page disent la même chose.

```bash
npx remotion render TattlePromoVertical out/tattle-promo-9x16-en.mp4 --props='{"lang":"en"}'
```

## Audio (facultatif)

Aucune musique n'est fournie. Pour en ajouter une dont vous avez les droits :
déposez le fichier dans `public/audio/`, puis passez-le en prop (fondu d'entrée et de sortie inclus).

```bash
npx remotion render TattlePromo out/tattle-promo-16x9.mp4 --props='{"soundtrack":"audio/soundtrack.mp3","soundtrackVolume":0.8}'
```

## Structure

- `src/Promo.tsx` : l'ordre et la durée des scènes (chevauchement de 10 images pour les fondus).
- `src/scenes/` : Hook, Logo, Widget, Context, Triage, Fix, Outro.
- `src/components/` : fond animé, logo, typo cinétique, curseur, glyphes de statut, mise en page 16:9 / 9:16.
- `src/i18n.tsx` : les textes du film, en français et en anglais.
- `src/theme.ts` : couleurs et polices reprises de `apps/web/src/styles.css` et du widget.

Les maquettes redessinent les vrais écrans (widget dans la langue du film, tableau
de bord en anglais comme dans l'app) ; la boutique « Lune » et les personnes sont fictives.
