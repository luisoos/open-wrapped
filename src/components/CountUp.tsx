import { useEffect, useSyncExternalStore } from 'react';
import { animate, motion, useMotionValue, useTransform } from 'framer-motion';
import { getCaptureMode, subscribeToCaptureMode } from '../lib/captureMode';

interface CountUpProps {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
  duration?: number;
}

export function CountUp({ value, decimals = 0, prefix = '', suffix = '', className, duration = 1.35 }: CountUpProps) {
  const motionValue = useMotionValue(0);
  const captureMode = useSyncExternalStore(subscribeToCaptureMode, getCaptureMode, () => false);
  const display = useTransform(motionValue, (current) =>
    `${prefix}${current.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}${suffix}`,
  );
  const captureValue = `${prefix}${value.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}${suffix}`;

  useEffect(() => {
    if (captureMode) {
      motionValue.set(value);
      return;
    }

    const controls = animate(motionValue, value, { duration, ease: [0.16, 1, 0.3, 1] });
    return () => controls.stop();
  }, [captureMode, duration, motionValue, value]);

  return (
    <motion.span className={className} data-capture-count={captureValue}>
      {display}
    </motion.span>
  );
}
