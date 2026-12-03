# DenseCritic project page

Website: **https://densecritic.github.io/**, served from the `densecritic/densecritic.github.io` organization repository.

A lightweight GitHub Pages research website inspired by OCELOT and Nerfies. The deployed website lives in `dist/` and uses plain HTML, CSS, and JavaScript with no runtime dependencies or build step.

## Preview

```sh
python -m http.server 8788 --directory dist
```

Open `http://localhost:8788`.

## Content and release links

Edit `dist/index.html` for page text and authors. Set public paper, code, and dataset URLs in `dist/data/site.json`; a null URL displays “coming soon.” No unpublished paper repository is linked or included.

## Refresh from the paper

`scripts/export_paper_assets.py` reads the sibling Overleaf checkout at `../overleaf_papers/densecritic`. Pull Overleaf before exporting. The main figures are those included in the paper. All eight main-paper figures are shown openly. The task examples extract only the text and embedded images printed in **Tables S14–S18 in the compiled `paper_supplement.pdf`** and reflow them into responsive web cards with critique and verification views. Historical standalone gallery files and full-page appendix screenshots are not used. Interactive results are parsed from **Table 3 in the compiled `main.pdf`**, retaining only the metrics and precision printed there. The script never changes the paper, regenerates plots, or edits the appendix. It requires PyMuPDF and Pillow.

```sh
python scripts/export_paper_assets.py
```

The figure and data source hashes and Overleaf commit are recorded in `dist/data/provenance.json`. Review HTML narrative statistics if the paper changes. Resource links in `dist/data/site.json` are maintained separately.

## Deployment

The GitHub Actions workflow publishes `dist/` to GitHub Pages on pushes to `main`. In repository settings, use **GitHub Actions** as the Pages build source.
