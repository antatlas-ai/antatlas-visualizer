import type { ReactFlowProps } from '@xyflow/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { FeatureListItem } from './list-features.ts';

/** The time that the pointer stays on a feature before its tooltip shows. */
const HOVER_DELAY_MS = 300;

/** The feature below the pointer, or with the keyboard focus, and its node on the map. */
export interface HoveredFeature {
  feature: FeatureListItem;
  nodeElement: Element;
}

type HoverHandlers = Pick<
  ReactFlowProps,
  | 'onNodeMouseEnter'
  | 'onNodeMouseLeave'
  | 'onMouseMove'
  | 'onMouseLeave'
  | 'onMoveStart'
  | 'onMoveEnd'
  | 'onFocus'
  | 'onBlur'
  | 'onClickCapture'
>;

/**
 * The feature that shows its tooltip (S38), and the handlers for React Flow. A node has the id of its
 * feature; a node of the code and the app have no feature, thus no tooltip. The tooltip comes after a
 * delay. It goes when the pointer or the focus leaves, on a click, when the map moves or changes its
 * size, and on Escape, Enter and Space: these also stop a tooltip that waits (qa of S38).
 * `layout` is the layout of the theme: a new one moves the nodes or removes them.
 */
export function useHoveredFeature(
  features: readonly FeatureListItem[],
  layout: unknown,
): { hovered: HoveredFeature | undefined; hoverHandlers: HoverHandlers } {
  const [target, setTarget] = useState<{ featureId: string; nodeElement: Element } | undefined>();
  const delay = useRef<number | undefined>(undefined);
  const clickPoint = useRef<{ x: number; y: number } | undefined>(undefined);

  const hoverHandlers = useMemo((): HoverHandlers => {
    const hide = (): void => {
      window.clearTimeout(delay.current);
      setTarget(undefined);
    };
    const showLater = (featureId: string, nodeElement: Element): void => {
      hide();
      delay.current = window.setTimeout(() => {
        if (nodeElement.isConnected) setTarget({ featureId, nodeElement });
      }, HOVER_DELAY_MS);
    };
    const isAtClick = (event: { clientX: number; clientY: number }): boolean =>
      event.clientX === clickPoint.current?.x && event.clientY === clickPoint.current.y;
    const forgetClickAfterMove = (event: { clientX: number; clientY: number }): void => {
      if (!isAtClick(event)) clickPoint.current = undefined;
    };
    return {
      onNodeMouseEnter: (event, node) => {
        // A click gives a new layout: the nodes move below a pointer that stays, and the browser tells
        // a new enter. Only a pointer that moves shows a tooltip again. A pressed button moves the map.
        if (event.buttons === 0 && !isAtClick(event)) showLater(node.id, event.currentTarget);
      },
      onNodeMouseLeave: hide,
      onMouseMove: forgetClickAfterMove,
      onMouseLeave: forgetClickAfterMove,
      onClickCapture: (event) => {
        clickPoint.current = { x: event.clientX, y: event.clientY };
        hide();
      },
      // React Flow moves the map itself, without an event, to a node that gets the focus: the tooltip
      // of this node still comes.
      onMoveStart: (event) => (event ? hide() : setTarget(undefined)),
      onMoveEnd: () => setTarget(findShownTarget),
      onFocus: (event) => {
        const nodeElement = event.target.closest('.react-flow__node');
        const featureId = nodeElement?.getAttribute('data-id');
        if (nodeElement && featureId && event.target.matches(':focus-visible')) showLater(featureId, nodeElement);
      },
      onBlur: hide,
    };
  }, []);
  useEffect(() => () => window.clearTimeout(delay.current), []);

  // React Flow draws a new layout after this effect: then the tooltip goes to the new place of its node.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new layout is the reason to measure again.
  useEffect(() => {
    const frame = requestAnimationFrame(() => setTarget(findShownTarget));
    return () => cancelAnimationFrame(frame);
  }, [layout]);

  const feature = target && features.find((item) => item.id === target.featureId);
  const isShown = feature !== undefined;
  // Enter and Space act on the feature as a click. The first Escape hides the tooltip, the next one
  // closes the panel. An Escape before the tooltip shows closes the panel too. A dialog uses its own Escape.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (!['Escape', 'Enter', ' '].includes(event.key)) return;
      if (event.target instanceof Element && event.target.closest('dialog')) return;
      if (event.key === 'Escape' && isShown) event.preventDefault();
      window.clearTimeout(delay.current);
      setTarget(undefined);
    };
    document.addEventListener('keydown', onKeyDown, { capture: true });
    return () => document.removeEventListener('keydown', onKeyDown, { capture: true });
  }, [isShown]);

  // A map of another size can end above the tooltip, or have its node out of the view.
  const nodeElement = target?.nodeElement;
  useEffect(() => {
    const map = nodeElement?.closest('.react-flow');
    if (!map) return;
    const { clientWidth, clientHeight } = map;
    const observer = new ResizeObserver(() => {
      if (map.clientWidth !== clientWidth || map.clientHeight !== clientHeight) setTarget(undefined);
    });
    observer.observe(map);
    return () => observer.disconnect();
  }, [nodeElement]);

  const hovered = useMemo(
    () => (feature && target ? { feature, nodeElement: target.nodeElement } : undefined),
    [feature, target],
  );
  return { hovered, hoverHandlers };
}

/** A new target with the same node, so that the tooltip measures it again. Absent when the node is gone. */
function findShownTarget<Target extends { nodeElement: Element }>(target: Target | undefined): Target | undefined {
  return target?.nodeElement.isConnected ? { ...target } : undefined;
}
