import { useEffect, RefObject } from 'react';

/**
 * Dismisses floating popovers, dropdowns, and drawers when clicking outside
 * or pressing the Escape key.
 */
export function useDismissableLayer(
  isOpen: boolean,
  onClose: () => void,
  refs: RefObject<HTMLElement | null>[]
) {
  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      const inside = refs.some((r) => r.current && r.current.contains(target));
      if (!inside) {
        onClose();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown, { passive: true });
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose, refs]);
}
