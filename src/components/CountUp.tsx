import { useEffect } from 'react';
import { animate, motion, useMotionValue, useTransform } from 'framer-motion';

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
  const display = useTransform(motionValue, (current) =>
    `${prefix}${current.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}${suffix}`,
  );

  useEffect(() => {
    const controls = animate(motionValue, value, { duration, ease: [0.16, 1, 0.3, 1] });
    return () => controls.stop();
  }, [duration, motionValue, value]);

  return <motion.span className={className}>{display}</motion.span>;
}
