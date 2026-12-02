import type { ReactFlowProps } from '@xyflow/react';
import { type HTMLAttributes, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { TooltipItem } from './list-features.ts';

/** The time that the pointer stays on a feature before its tooltip shows. */
const HOVER_DELAY_MS = 300;
/** The time that the pointer has to go from a node to its tooltip. */
const LEAVE_DELAY_MS = 150;

/** The feature below the pointer, or with the keyboard focus, and its node on the map. */
export interface HoveredFeature {
  feature: TooltipItem;
  nodeElement: Element;
}

/** The feature that can show its tooltip, before the page finds its data. */
interface TooltipTarget {
  featureId: string;
  nodeElement: Element;
}

type HoverHandlers = Pick<
  ReactFlowProps,
  | 'onNodeMouseEnter'
  | 'onNodeMouseMove'
  | 'onNodeMouseLeave'
  | 'onMouseMove'
  | 'onMouseLeave'
  | 'onMoveStart'
  | 'onMove'
  | 'onMoveEnd'
  | 'onFocus'
  | 'onBlur'
  | 'onClickCapture'
>;

/** The pointer can go to the tooltip and select its text (WCAG 1.4.13). */
export type TooltipHandlers = Pick<
  HTMLAttributes<HTMLElement>,
  'onMouseEnter' | 'onMouseLeave' | 'onMouseUp' | 'onWheel'
>;

/**
 * The feature that shows its tooltip (S38), and the handlers for React Flow and for the tooltip. A node
 * has the id of its feature; a node of the code and the app have no feature, thus no tooltip. «Not
 * reached» has one only with edits: it is then in `features` (S39a). The
 * feature of the open panel has none too: the panel tells the same text.
 * The tooltip comes after a delay. It stays while the pointer is on its node or on the tooltip. It goes
 * on a click, when the map moves or changes its size, and on Escape, Enter and Space: these also stop a
 * tooltip that waits (qa of S38). `layout` is the layout of the theme: a new one moves the nodes or
 * removes them.
 */
export function useHoveredFeature(
  features: readonly TooltipItem[],
  layout: unknown,
  selectedId: string | undefined,
): { hovered: HoveredFeature | undefined; hoverHandlers: HoverHandlers; tooltipHandlers: TooltipHandlers } {
  const [target, setTarget] = useState<TooltipTarget | undefined>();
  const shown = useRef<TooltipTarget | undefined>(undefined);
  const showDelay = useRef<number | undefined>(undefined);
  const hideDelay = useRef<number | undefined>(undefined);
  // The node below the pointer, also after Escape: its tooltip does not come back before a click or a leave.
  const pointedId = useRef<string | undefined>(undefined);
  const clickPoint = useRef<{ x: number; y: number } | undefined>(undefined);
  const isMapMoving = useRef(false);
  const isPointerOnTooltip = useRef(false);

  const changeTarget = useCallback((next: TooltipTarget | undefined): void => {
    shown.current = next;
    if (!next) isPointerOnTooltip.current = false;
    setTarget(next);
  }, []);
  const stopDelays = useCallback((): void => {
    window.clearTimeout(showDelay.current);
    window.clearTimeout(hideDelay.current);
  }, []);

  const { hoverHandlers, tooltipHandlers } = useMemo((): {
    hoverHandlers: HoverHandlers;
    tooltipHandlers: TooltipHandlers;
  } => {
    const hide = (): void => {
      stopDelays();
      pointedId.current = undefined;
      changeTarget(undefined);
    };
    const hideLater = (): void => {
      window.clearTimeout(hideDelay.current);
      hideDelay.current = window.setTimeout(() => {
        // A tooltip of the keyboard focus stays until the focus leaves.
        if (!shown.current?.nodeElement.matches(':focus-visible')) changeTarget(undefined);
      }, LEAVE_DELAY_MS);
    };
    const showLater = (featureId: string, nodeElement: Element): void => {
      window.clearTimeout(showDelay.current);
      if (shown.current?.featureId === featureId) {
        window.clearTimeout(hideDelay.current);
        return;
      }
      const show = (): void => {
        // The map moves itself, for example to a feature of the search: the tooltip waits for its end.
        if (isMapMoving.current) {
          showDelay.current = window.setTimeout(show, HOVER_DELAY_MS);
        } else if (nodeElement.isConnected) {
          window.clearTimeout(hideDelay.current);
          changeTarget({ featureId, nodeElement });
        }
      };
      showDelay.current = window.setTimeout(show, HOVER_DELAY_MS);
    };
    const isAtClick = (event: { clientX: number; clientY: number }): boolean =>
      event.clientX === clickPoint.current?.x && event.clientY === clickPoint.current.y;
    const forgetClickAfterMove = (event: { clientX: number; clientY: number }): void => {
      if (!isAtClick(event)) clickPoint.current = undefined;
    };
    const keepClickPoint = (event: { clientX: number; clientY: number }): void => {
      clickPoint.current = { x: event.clientX, y: event.clientY };
    };
    const onNodePointer: HoverHandlers['onNodeMouseEnter'] = (event, node) => {
      // A click gives a new layout: the nodes move below a pointer that stays, and the browser tells a
      // new enter. Only a pointer that moves shows a tooltip again. A pressed button moves the map.
      if (event.buttons !== 0 || isAtClick(event) || pointedId.current === node.id) return;
      pointedId.current = node.id;
      showLater(node.id, event.currentTarget);
    };
    return {
      hoverHandlers: {
        onNodeMouseEnter: onNodePointer,
        onNodeMouseMove: onNodePointer,
        onNodeMouseLeave: (_event, node) => {
          pointedId.current = undefined;
          window.clearTimeout(showDelay.current);
          if (shown.current?.featureId === node.id) hideLater();
        },
        onMouseMove: forgetClickAfterMove,
        onMouseLeave: forgetClickAfterMove,
        onClickCapture: (event) => {
          keepClickPoint(event);
          hide();
        },
        // React Flow moves the map itself, without an event, to a node that gets the focus: the tooltip
        // of this node still comes.
        onMoveStart: (event) => {
          isMapMoving.current = true;
          if (event) hide();
          else changeTarget(undefined);
        },
        onMove: (event) => {
          if (event) hide();
        },
        onMoveEnd: () => {
          isMapMoving.current = false;
          changeTarget(findShownTarget(shown.current));
        },
        onFocus: (event) => {
          const nodeElement = event.target.closest('.react-flow__node');
          const featureId = nodeElement?.getAttribute('data-id');
          if (nodeElement && featureId && event.target.matches(':focus-visible')) showLater(featureId, nodeElement);
        },
        // A press on the text of the tooltip takes the focus from the node.
        onBlur: () => {
          if (!isPointerOnTooltip.current) hide();
        },
      },
      tooltipHandlers: {
        onMouseEnter: () => {
          isPointerOnTooltip.current = true;
          stopDelays();
        },
        onMouseLeave: () => {
          isPointerOnTooltip.current = false;
          hideLater();
        },
        // A click hides the tooltip, and the nodes below it are free. A selected text keeps it.
        onMouseUp: (event) => {
          if (window.getSelection()?.toString()) return;
          keepClickPoint(event);
          hide();
        },
        // The next turn of the wheel moves the map.
        onWheel: hide,
      },
    };
  }, [changeTarget, stopDelays]);
  useEffect(() => stopDelays, [stopDelays]);

  // React Flow draws a new layout after this effect: then the tooltip goes to the new place of its node.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new layout is the reason to measure again.
  useEffect(() => {
    const frame = requestAnimationFrame(() => changeTarget(findShownTarget(shown.current)));
    return () => cancelAnimationFrame(frame);
  }, [layout]);

  const feature =
    target && target.featureId !== selectedId ? features.find((item) => item.id === target.featureId) : undefined;
  const isShown = feature !== undefined;
  // Enter and Space act on the feature as a click. The first Escape hides the tooltip, the next one
  // closes the panel. An Escape before the tooltip shows closes the panel too. A dialog uses its own Escape.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (!['Escape', 'Enter', ' '].includes(event.key)) return;
      if (event.target instanceof Element && event.target.closest('dialog')) return;
      if (event.key === 'Escape' && isShown) event.preventDefault();
      stopDelays();
      changeTarget(undefined);
    };
    document.addEventListener('keydown', onKeyDown, { capture: true });
    return () => document.removeEventListener('keydown', onKeyDown, { capture: true });
  }, [isShown, changeTarget, stopDelays]);

  // A map of another size can end above the tooltip, or have its node out of the view.
  const nodeElement = target?.nodeElement;
  useEffect(() => {
    const map = nodeElement?.closest('.react-flow');
    if (!map) return;
    const { clientWidth, clientHeight } = map;
    const observer = new ResizeObserver(() => {
      if (map.clientWidth !== clientWidth || map.clientHeight !== clientHeight) changeTarget(undefined);
    });
    observer.observe(map);
    return () => observer.disconnect();
  }, [nodeElement, changeTarget]);

  const hovered = useMemo(
    () => (feature && target ? { feature, nodeElement: target.nodeElement } : undefined),
    [feature, target],
  );
  return { hovered, hoverHandlers, tooltipHandlers };
}

/** A new target with the same node, so that the tooltip measures it again. Absent when the node is gone. */
function findShownTarget(target: TooltipTarget | undefined): TooltipTarget | undefined {
  return target?.nodeElement.isConnected ? { ...target } : undefined;
}
