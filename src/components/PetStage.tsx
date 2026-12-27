import React, { forwardRef, Suspense, useCallback, useEffect, useImperativeHandle, useRef } from 'react';
import { ActionState, CoatingAsset, FormId, HitZone, PerformanceTier, Sprite2DVariant } from '../core/types';
import { SpriteStage2D } from './SpriteStage2D';
import type { Stage3DHandle } from './Stage3D';

const LazyStage3D = React.lazy(() => import('./Stage3D'));

export interface PetStageProps {
  formId: FormId;
  coating: CoatingAsset | null;
  use3DEngine: boolean;
  sprite2DVariant?: Sprite2DVariant;
  custom2DImageUrl?: string;
  action: ActionState;
  walkFacing: -1 | 0 | 1;
  scale2D: number;
  scale3D: number;
  performanceTier: PerformanceTier;
  physicsEnabled: boolean;
  asleep: boolean;
  isElectron: boolean;
  checkerBackdrop?: boolean;
  stickyError?: string | null;
  onHitZoneClick?: (zone: HitZone) => void;
  onDoubleClickModel?: () => void;
  onOpenWheel?: () => void;
  onPointerOverModelChange?: (isOver: boolean) => void;
  onScaleChange?: (newScale: number) => void;
  onModelStatusChange?: (status: { loading: boolean; error: string | null; label: string }) => void;
  onPmxLoadedChange?: (loaded: boolean) => void;
  onFallbackTo2D?: (errorMsg: string) => void;
  onCustomImageFailed?: (errorMsg: string) => void;
}

export interface PetStageHandle {
  resetView: () => void;
  playVmd: (vmdUrl: string) => Promise<boolean>;
  stopVmd: () => void;
  setAction: (action: ActionState, durationMs?: number) => void;
  setWalkDirection: (dir: -1 | 0 | 1) => void;
}

interface Stage3DErrorBoundaryProps {
  resetKey: string;
  onError: (msg: string) => void;
  children: React.ReactNode;
}

interface Stage3DErrorBoundaryState {
  hasError: boolean;
}

class Stage3DErrorBoundary extends React.Component<Stage3DErrorBoundaryProps, Stage3DErrorBoundaryState> {
  public state: Stage3DErrorBoundaryState = { hasError: false };

  public static getDerivedStateFromError(): Stage3DErrorBoundaryState {
    return { hasError: true };
  }

  public componentDidCatch(error: Error) {
    const detail = error?.message ? `（${error.message}）` : '';
    this.props.onError(`3D 引擎加载失败${detail}，已自动切回纯 2D 精绘立绘`);
  }

  public componentDidUpdate(prevProps: Stage3DErrorBoundaryProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false });
    }
  }

  public render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

export const PetStage = forwardRef<PetStageHandle, PetStageProps>(
  (
    {
      formId,
      coating,
      use3DEngine,
      sprite2DVariant,
      custom2DImageUrl,
      action,
      walkFacing,
      scale2D,
      scale3D,
      performanceTier,
      physicsEnabled,
      asleep,
      isElectron,
      checkerBackdrop,
      stickyError,
      onHitZoneClick,
      onDoubleClickModel,
      onOpenWheel,
      onPointerOverModelChange,
      onScaleChange,
      onModelStatusChange,
      onPmxLoadedChange,
      onFallbackTo2D,
      onCustomImageFailed,
    },
    ref,
  ) => {
    const stage3DRef = useRef<Stage3DHandle | null>(null);
    const use3DEngineRef = useRef(use3DEngine);
    use3DEngineRef.current = use3DEngine;

    const onScaleChangeRef = useRef(onScaleChange);
    onScaleChangeRef.current = onScaleChange;

    // Preserve 3D->2D fallback error across SpriteStage2D mount status emissions for the same form+coating
    const contextKey = `${formId}:${coating?.id ?? 'builtin'}`;
    const stickyFallbackRef = useRef<{ key: string; message: string } | null>(null);
    const prevStickyErrorPropRef = useRef<string | null | undefined>(stickyError);

    useEffect(() => {
      if (stickyFallbackRef.current && stickyFallbackRef.current.key !== contextKey) {
        stickyFallbackRef.current = null;
      }
    }, [contextKey]);

    useEffect(() => {
      if (prevStickyErrorPropRef.current && !stickyError) {
        stickyFallbackRef.current = null;
      }
      prevStickyErrorPropRef.current = stickyError;
    }, [stickyError]);

    // Ensure reactive PMX state is cleared immediately whenever 3D mode is inactive
    useEffect(() => {
      if (!use3DEngine) {
        onPmxLoadedChange?.(false);
      }
    }, [use3DEngine, onPmxLoadedChange]);

    // Electron dynamic window resize anchored to bottom-center via main process clamp
    const activeScale = use3DEngine ? scale3D : scale2D;
    const lastWindowSizeRef = useRef<{ w: number; h: number }>({ w: 420, h: 540 });

    useEffect(() => {
      if (!isElectron || !window.selenaAPI?.setPetWindowSize) return;
      const factor = Math.max(1, activeScale);
      const targetW = Math.round(420 * factor);
      const targetH = Math.round(540 * factor);
      if (lastWindowSizeRef.current.w === targetW && lastWindowSizeRef.current.h === targetH) {
        return;
      }
      lastWindowSizeRef.current = { w: targetW, h: targetH };
      window.selenaAPI.setPetWindowSize(targetW, targetH);
    }, [isElectron, activeScale]);

    const handleFallbackTo2D = useCallback(
      (errMsg: string) => {
        stickyFallbackRef.current = { key: contextKey, message: errMsg };
        onFallbackTo2D?.(errMsg);
      },
      [contextKey, onFallbackTo2D],
    );

    const handle2DModelStatusChange = useCallback(
      (status: { loading: boolean; error: string | null; label: string }) => {
        const preservedError =
          status.error ??
          stickyError ??
          (stickyFallbackRef.current?.key === contextKey ? stickyFallbackRef.current.message : null);
        onModelStatusChange?.(preservedError ? { ...status, error: preservedError } : status);
      },
      [contextKey, stickyError, onModelStatusChange],
    );

    useImperativeHandle(
      ref,
      () => ({
        resetView: () => {
          if (use3DEngineRef.current && stage3DRef.current) {
            stage3DRef.current.resetCamera();
          } else {
            onScaleChangeRef.current?.(1.0);
          }
        },
        playVmd: async (vmdUrl: string) => {
          if (!use3DEngineRef.current || !stage3DRef.current) return false;
          return stage3DRef.current.playVmd(vmdUrl);
        },
        stopVmd: () => {
          stage3DRef.current?.stopVmd();
        },
        setAction: (nextAction: ActionState, durationMs?: number) => {
          stage3DRef.current?.setAction(nextAction, durationMs);
        },
        setWalkDirection: (dir: -1 | 0 | 1) => {
          stage3DRef.current?.setWalkDirection(dir);
        },
      }),
      [],
    );

    if (use3DEngine) {
      return (
        <Stage3DErrorBoundary resetKey={`${contextKey}:3d`} onError={handleFallbackTo2D}>
          <Suspense fallback={null}>
            <LazyStage3D
              ref={stage3DRef}
              formId={formId}
              coating={coating}
              action={action}
              walkFacing={walkFacing}
              modelScale={scale3D}
              performanceTier={performanceTier}
              physicsEnabled={physicsEnabled}
              asleep={asleep}
              onHitZoneClick={onHitZoneClick}
              onDoubleClickModel={onDoubleClickModel}
              onPointerOverModelChange={onPointerOverModelChange}
              onScaleChange={onScaleChange}
              onModelStatusChange={onModelStatusChange}
              onPmxLoadedChange={onPmxLoadedChange}
              onFallbackTo2D={handleFallbackTo2D}
            />
          </Suspense>
        </Stage3DErrorBoundary>
      );
    }

    return (
      <SpriteStage2D
        formId={formId}
        sprite2DVariant={sprite2DVariant}
        customImageUrl={custom2DImageUrl}
        action={action}
        walkFacing={walkFacing}
        modelScale={scale2D}
        performanceTier={performanceTier}
        asleep={asleep}
        isElectron={isElectron}
        checkerBackdrop={checkerBackdrop}
        onHitZoneClick={onHitZoneClick}
        onDoubleClickModel={onDoubleClickModel}
        onOpenWheel={onOpenWheel}
        onPointerOverModelChange={onPointerOverModelChange}
        onScaleChange={onScaleChange}
        onModelStatusChange={handle2DModelStatusChange}
        onCustomImageFailed={onCustomImageFailed}
      />
    );
  },
);

PetStage.displayName = 'PetStage';

export default PetStage;
