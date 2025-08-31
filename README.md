# 🧱 Tetris — Static Vanilla JS

Tetris clásico hecho con **HTML/CSS/JS puros**, 100% **estático** y listo para publicar en **GitHub Pages**.

## 🚀 Cómo usar
1. **Descarga** el ZIP y descomprímelo.
2. Abre `index.html` en un navegador moderno.
3. Publicación en **GitHub Pages**:
   - Crea un repo y sube los archivos a `main`.
   - *Settings → Pages* → *Deploy from branch* → carpeta raíz `/`.

## 🎮 Controles
- **←/→** mover · **↓** caída suave · **Z/X** rotar · **Space** caída dura  
- **C** guardar (hold) · **P** pausa · **R** reiniciar
- Botones táctiles incluidos para móvil.

## 📈 Mecánicas
- Tablero 10×20 con cuadrícula.
- Generador **7-bag** (todas las piezas en orden aleatorio).
- **Ghost piece**, **Hold**, **Siguiente** pieza.
- Puntuación por líneas: 1=100, 2=300, 3=500, 4=800 × nivel. Bonus por caída dura.
- Velocidad aumenta cada 10 líneas (ajustable con selector de velocidad).
- Récord con `localStorage`.

## 🛠️ Estructura
- `index.html` — interfaz, paneles y botones táctiles.
- `style.css` — estilos responsive y paneles.
- `script.js` — lógica del juego y renderizado canvas.
- `favicon.svg`
- `README.md`

¡A disfrutar! 😀
