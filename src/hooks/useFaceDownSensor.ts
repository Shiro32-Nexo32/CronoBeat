import { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Motion } from '@capacitor/motion';

interface UseFaceDownOptions {
  enabled: boolean;
  onFaceDownTriggered: () => void;
}

/**
 * Detecta cuando el móvil se gira boca abajo sobre la mesa para iniciar la canción sin spoilers.
 * Usa `@capacitor/motion` en Android APK y `DeviceOrientationEvent` en navegador móvil.
 */
export function useFaceDownSensor({
  enabled,
  onFaceDownTriggered,
}: UseFaceDownOptions) {
  const [isFaceDown, setIsFaceDown] = useState(false);
  const [sensorSupported, setSensorSupported] = useState(false);
  const callbackRef = useRef(onFaceDownTriggered);
  const lastStateRef = useRef(false);
  const debounceTimerRef = useRef<number | null>(null);

  useEffect(() => {
    callbackRef.current = onFaceDownTriggered;
  }, [onFaceDownTriggered]);

  useEffect(() => {
    if (!enabled) {
      setIsFaceDown(false);
      lastStateRef.current = false;
      return;
    }

    const handleReading = (currentlyFaceDown: boolean) => {
      if (currentlyFaceDown === lastStateRef.current) return;

      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current);
      }

      debounceTimerRef.current = window.setTimeout(() => {
        lastStateRef.current = currentlyFaceDown;
        setIsFaceDown(currentlyFaceDown);
        if (currentlyFaceDown) {
          callbackRef.current();
        }
      }, 500);
    };

    let removeCapListener: (() => void) | null = null;
    let active = true;

    if (Capacitor.isNativePlatform()) {
      setSensorSupported(true);
      Motion.addListener('accel', (event) => {
        if (!active) return;
        const z = event.accelerationIncludingGravity?.z ?? 0;
        // En Android, móvil boca abajo sobre la mesa suele dar z < -7.5 m/s²
        handleReading(z < -7.5);
      }).then((handle) => {
        removeCapListener = () => handle.remove();
      });
    } else if (typeof window !== 'undefined' && 'DeviceOrientationEvent' in window) {
      const onOrientation = (e: DeviceOrientationEvent) => {
        if (e.beta === null) return;
        setSensorSupported(true);
        // beta cerca de ±180 indica teléfono boca abajo
        handleReading(Math.abs(e.beta) > 150);
      };
      window.addEventListener('deviceorientation', onOrientation);
      removeCapListener = () =>
        window.removeEventListener('deviceorientation', onOrientation);
    }

    return () => {
      active = false;
      if (debounceTimerRef.current) window.clearTimeout(debounceTimerRef.current);
      removeCapListener?.();
    };
  }, [enabled]);

  return { isFaceDown, sensorSupported };
}
