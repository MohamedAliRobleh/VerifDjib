// Genere les icones PWA (icon-192, icon-512, icon-maskable-512, apple-touch-icon,
// favicon) en PNG purs, sans dependance d'image : encodeur PNG ecrit a la main
// (node:zlib fournit deflate + crc32), car la machine ne dispose d'aucun outil
// de rasterisation (pas d'ImageMagick, pas de Pillow). Motif : meme fanion-bouclier
// que la marque dans public/css/styles.css, pour une icone d'application coherente.
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DOSSIER_ICONES = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons');

const FOND = [0x0b, 0x4a, 0x6f]; // --couleur-primaire
const TRAIT = [0xff, 0xff, 0xff];
const SOUS_ECHANTILLONS = 4; // supersampling pour l'anticrenelage

function u32be(valeur) {
  const buf = Buffer.alloc(4);
  buf.writeUInt32BE(valeur >>> 0, 0);
  return buf;
}

function creerChunkPng(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const corps = Buffer.concat([typeBuf, data]);
  return Buffer.concat([u32be(data.length), corps, u32be(crc32(corps))]);
}

function encoderPng(largeur, hauteur, rgba) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(largeur, 0);
  ihdrData.writeUInt32BE(hauteur, 4);
  ihdrData[8] = 8; // profondeur par canal
  ihdrData[9] = 6; // RGBA
  ihdrData[10] = 0;
  ihdrData[11] = 0;
  ihdrData[12] = 0;

  const octetsParLigne = largeur * 4;
  const brut = Buffer.alloc((octetsParLigne + 1) * hauteur);
  for (let y = 0; y < hauteur; y++) {
    const decalage = y * (octetsParLigne + 1);
    brut[decalage] = 0; // filtre "none"
    rgba.copy(brut, decalage + 1, y * octetsParLigne, (y + 1) * octetsParLigne);
  }

  return Buffer.concat([
    signature,
    creerChunkPng('IHDR', ihdrData),
    creerChunkPng('IDAT', deflateSync(brut, { level: 9 })),
    creerChunkPng('IEND', Buffer.alloc(0))
  ]);
}

// Distance signee a un rectangle a coins arrondis (Inigo Quilez) : <= 0 = dedans.
function sdfRectArrondi(px, py, cx, cy, demiLargeur, demiHauteur, rayon) {
  const qx = Math.abs(px - cx) - (demiLargeur - rayon);
  const qy = Math.abs(py - cy) - (demiHauteur - rayon);
  const ax = Math.max(qx, 0);
  const ay = Math.max(qy, 0);
  return Math.sqrt(ax * ax + ay * ay) - rayon + Math.min(Math.max(qx, qy), 0);
}

function distanceSegment(px, py, ax, ay, bx, by) {
  const abx = bx - ax;
  const aby = by - ay;
  const abLenCarre = abx * abx + aby * aby;
  const t = abLenCarre === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / abLenCarre));
  const cx = ax + t * abx;
  const cy = ay + t * aby;
  return Math.hypot(px - cx, py - cy);
}

function dessinerIcone(taille, { echelleContenu, arrondi }) {
  const pixels = Buffer.alloc(taille * taille * 4);
  const centre = taille / 2;
  const rayonCoin = taille * 0.22;

  const echelle = taille * echelleContenu;
  const decalage = (taille - echelle) / 2;
  const pt = (nx, ny) => [decalage + nx * echelle, decalage + ny * echelle];
  const [p1x, p1y] = pt(0.27, 0.52);
  const [p2x, p2y] = pt(0.44, 0.69);
  const [p3x, p3y] = pt(0.76, 0.33);
  const epaisseurTrait = echelle * 0.1;

  for (let y = 0; y < taille; y++) {
    for (let x = 0; x < taille; x++) {
      let couvertureFond = 0;
      let couvertureTrait = 0;

      for (let sy = 0; sy < SOUS_ECHANTILLONS; sy++) {
        for (let sx = 0; sx < SOUS_ECHANTILLONS; sx++) {
          const px = x + (sx + 0.5) / SOUS_ECHANTILLONS;
          const py = y + (sy + 0.5) / SOUS_ECHANTILLONS;

          const dansFond = arrondi
            ? sdfRectArrondi(px, py, centre, centre, taille / 2, taille / 2, rayonCoin) <= 0
            : true;
          if (dansFond) couvertureFond++;

          const d1 = distanceSegment(px, py, p1x, p1y, p2x, p2y);
          const d2 = distanceSegment(px, py, p2x, p2y, p3x, p3y);
          if (Math.min(d1, d2) <= epaisseurTrait / 2) couvertureTrait++;
        }
      }

      const total = SOUS_ECHANTILLONS * SOUS_ECHANTILLONS;
      const alphaFond = couvertureFond / total;
      const alphaTrait = couvertureTrait / total;
      const i = (y * taille + x) * 4;

      pixels[i] = Math.round(TRAIT[0] * alphaTrait + FOND[0] * (1 - alphaTrait));
      pixels[i + 1] = Math.round(TRAIT[1] * alphaTrait + FOND[1] * (1 - alphaTrait));
      pixels[i + 2] = Math.round(TRAIT[2] * alphaTrait + FOND[2] * (1 - alphaTrait));
      pixels[i + 3] = Math.round(alphaFond * 255);
    }
  }

  return pixels;
}

function genererFichier(nom, taille, options) {
  const pixels = dessinerIcone(taille, options);
  const png = encoderPng(taille, taille, pixels);
  writeFileSync(path.join(DOSSIER_ICONES, nom), png);
  console.log(`cree: ${nom} (${taille}x${taille}, ${png.length} octets)`);
}

mkdirSync(DOSSIER_ICONES, { recursive: true });

genererFichier('icon-192.png', 192, { echelleContenu: 1, arrondi: true });
genererFichier('icon-512.png', 512, { echelleContenu: 1, arrondi: true });
genererFichier('icon-maskable-512.png', 512, { echelleContenu: 0.62, arrondi: false });
genererFichier('apple-touch-icon.png', 180, { echelleContenu: 0.82, arrondi: false });
genererFichier('favicon-48.png', 48, { echelleContenu: 1, arrondi: true });
