/**
 * Fades a removed element out while its height closes, so what is below slides up instead of
 * jumping. Takes no clicks meanwhile. Done at once under reduced motion.
 */
export async function collapse(element: HTMLElement): Promise<void> {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  element.inert = true;
  element.style.overflow = 'hidden';
  const { height, paddingBlock } = getComputedStyle(element);
  const easing = getComputedStyle(element).getPropertyValue('--vd-ease-out');
  await element.animate(
    [
      { height, paddingBlock, opacity: 1 },
      { height: 0, paddingBlock: 0, opacity: 0 },
    ],
    { duration: 200, easing, fill: 'forwards' },
  ).finished;
}
