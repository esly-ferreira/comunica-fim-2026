# DotGrid (fundo da linha do tempo)

Arquivos:
- `DotGrid.js` — motor WebGL (vanilla)
- `DotGrid.css` — estilos do canvas

Uso na página:

```html
<link rel="stylesheet" href="fundo/DotGrid.css">
<div id="timeline-dotgrid" class="dot-grid" aria-hidden="true"></div>
<script src="fundo/DotGrid.js"></script>
<script>
  mountDotGrid(document.getElementById('timeline-dotgrid'), {
    baseColor: '#3c693b',
    activeColor: '#dfe2df',
    shape: 'circle',
    dotSize: 4,
    gap: 20,
    proximity: 150,
    strength: 1,
    bounce: 0.55,
    tension: 0.35,
    returnDuration: 0.85,
    shockRadius: 300,
    shockStrength: 4.5,
    swell: 0.7,
    stretch: 0.45,
    glow: 0.45,
    fade: 0.12,
    intro: true
  });
</script>
```
