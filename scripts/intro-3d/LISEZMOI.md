# Scène 3D de l'intro

La scène (bureau, écran, clavier, tasse, téléphone, monstera) est construite dans Blender par `scene.py`.
`cuire.py` calcule la lumière avec Cycles, l'enregistre dans des textures et exporte la géométrie dans `intro3d/`.

```
python3.13 -m venv v && v/bin/pip install bpy==5.3.1 shapely pillow numpy
curl -L -o JetBrainsMono-Bold.ttf https://raw.githubusercontent.com/JetBrains/JetBrainsMono/master/fonts/ttf/JetBrainsMono-Bold.ttf
v/bin/python cuire.py sombre 72 1 ../../intro3d
v/bin/python cuire.py clair 72 1 ../../intro3d
```

Pour un brouillon en 30 secondes : `cuire.py sombre 10 0.5 …`. Si l'écran ou la tasse bougent dans `scene.py`,
reporter leur position dans les repères en haut de `intro.js`.
