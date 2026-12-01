import { useCallback, useEffect, useRef } from 'react';
import '@google/model-viewer';
import styles from './Product3DViewer.module.css';

const BASE_MODEL_URL = '/models/camiseta-base.glb';
const SAMPLE_SIZE = 100;

function sampleImageColor(imageUrl) {
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = SAMPLE_SIZE;
        canvas.height = SAMPLE_SIZE;
        const context = canvas.getContext('2d', { willReadFrequently: true });
        if (!context) {
          resolve(null);
          return;
        }

        context.drawImage(image, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
        const pixels = context.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE).data;
        const samplePixels = [];
        let whitePixels = 0;

        for (let y = 25; y < 75; y += 1) {
          for (let x = 30; x < 70; x += 1) {
            const index = (y * SAMPLE_SIZE + x) * 4;
            const [red, green, blue, alpha] = pixels.slice(index, index + 4);
            if (alpha < 128) continue;

            const isWhite = red > 245 && green > 245 && blue > 245;
            if (isWhite) whitePixels += 1;
            samplePixels.push({ red, green, blue, isWhite });
          }
        }

        if (!samplePixels.length) {
          resolve(null);
          return;
        }

        const whiteIsTheMainColor = whitePixels > samplePixels.length / 2;
        const selectedPixels = whiteIsTheMainColor
          ? samplePixels
          : samplePixels.filter((pixel) => !pixel.isWhite);
        if (!selectedPixels.length) {
          resolve(null);
          return;
        }

        const color = selectedPixels.reduce(
          (average, pixel) => ({
            red: average.red + pixel.red,
            green: average.green + pixel.green,
            blue: average.blue + pixel.blue,
          }),
          { red: 0, green: 0, blue: 0 },
        );
        resolve([
          color.red / selectedPixels.length / 255,
          color.green / selectedPixels.length / 255,
          color.blue / selectedPixels.length / 255,
        ]);
      } catch {
        resolve(null);
      }
    };
    image.onerror = () => resolve(null);
    image.src = imageUrl;
  });
}

export default function Product3DViewer({ modelUrl, productImage }) {
  const viewerRef = useRef(null);
  const baseFallbackRef = useRef(false);
  const imageColorRef = useRef(null);
  const resolvedModelUrl = String(modelUrl || '').trim() || BASE_MODEL_URL;

  const applyImageColor = useCallback(() => {
    if (
      resolvedModelUrl !== BASE_MODEL_URL &&
      !baseFallbackRef.current
    ) {
      return;
    }

    const materials = viewerRef.current?.model?.materials;
    const color = imageColorRef.current;
    if (!materials?.length || !color) return;

    try {
      materials.forEach((material) => {
        const pbrMaterial = material.pbrMetallicRoughness;
        if (!pbrMaterial) return;
        pbrMaterial.setBaseColorFactor([...color, 1]);
        pbrMaterial.setRoughnessFactor(0.85);
        pbrMaterial.setMetallicFactor(0.0);
      });
    } catch (error) {
      console.error('Não foi possível adaptar a cor do modelo 3D:', error);
    }
  }, [resolvedModelUrl]);

  useEffect(() => {
    baseFallbackRef.current = false;
  }, [resolvedModelUrl]);

  useEffect(() => {
    let active = true;
    imageColorRef.current = null;
    if (!productImage) return undefined;

    sampleImageColor(productImage)
      .then((color) => {
        if (!active) return;
        imageColorRef.current = color;
        applyImageColor();
      })
      .catch((error) => {
        if (active) {
          console.error('Não foi possível amostrar a imagem do produto:', error);
        }
      });

    return () => {
      active = false;
    };
  }, [applyImageColor, productImage]);

  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer) return undefined;

    viewer.addEventListener('load', applyImageColor);
    return () => viewer.removeEventListener('load', applyImageColor);
  }, [applyImageColor]);

  const handleModelError = () => {
    const viewer = viewerRef.current;
    if (!viewer) return;

    const fallbackUrl = new URL(BASE_MODEL_URL, window.location.href).href;
    if (viewer.src !== fallbackUrl) {
      baseFallbackRef.current = true;
      viewer.src = BASE_MODEL_URL;
    }
  };

  return (
    <model-viewer
      key={resolvedModelUrl}
      ref={viewerRef}
      className={styles.viewer}
      src={resolvedModelUrl}
      camera-controls
      auto-rotate
      tone-mapping="neutral"
      shadow-intensity="0.88"
      shadow-softness="0.6"
      touch-action="pan-y"
      style={{
        width: '100%',
        height: '320px',
        backgroundColor: '#f8f9fa',
        borderRadius: '8px',
      }}
      onError={handleModelError}
    />
  );
}
