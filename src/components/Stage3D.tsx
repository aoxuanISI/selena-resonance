import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { ActionState, CoatingAsset, FormId, HitZone, PerformanceTier } from '../core/types';
import { SelenaSceneController } from '../engine/SelenaScene';

export interface Stage3DProps {
  formId: FormId;
  coating: CoatingAsset | null;
  action: ActionState;
  walkFacing: -1 | 0 | 1;
  modelScale: number;
  performanceTier: PerformanceTier;
  physicsEnabled: boolean;
  asleep: boolean;
  onHitZoneClick?: (zone: HitZone) => void;
  onDoubleClickModel?: () => void;
  onPointerOverModelChange?: (isOver: boolean) => void;
  onScaleChange?: (newScale: number) => void;
  onModelStatusChange?: (status: { loading: boolean; error: string | null; label: string }) => void;
  onPmxLoadedChange?: (loaded: boolean) => void;
  onFallbackTo2D?: (errorMsg: string) => void;
}

export interface Stage3DHandle {
  resetCamera: () => void;
  playVmd: (vmdUrl: string) => Promise<boolean>;
  stopVmd: () => void;
  setAction: (action: ActionState, durationMs?: number) => void;
  setWalkDirection: (dir: -1 | 0 | 1) => void;
}

interface SyncedStage3DState {
  performanceTier: PerformanceTier;
  physicsEnabled: boolean;
  modelScale: number;
  asleep: boolean;
  action: ActionState;
  walkFacing: -1 | 0 | 1;
}

export const Stage3D = forwardRef<Stage3DHandle, Stage3DProps>(
  (
    {
      formId,
      coating,
      action,
      walkFacing,
      modelScale,
      performanceTier,
      physicsEnabled,
      asleep,
      onHitZoneClick,
      onDoubleClickModel,
      onPointerOverModelChange,
      onScaleChange,
      onModelStatusChange,
      onPmxLoadedChange,
      onFallbackTo2D,
    },
    ref,
  ) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const controllerRef = useRef<SelenaSceneController | null>(null);
    const syncedRef = useRef<SyncedStage3DState | null>(null);

    const callbacksRef = useRef({
      onHitZoneClick,
      onDoubleClickModel,
      onPointerOverModelChange,
      onScaleChange,
      onModelStatusChange,
      onPmxLoadedChange,
      onFallbackTo2D,
    });
    callbacksRef.current = {
      onHitZoneClick,
      onDoubleClickModel,
      onPointerOverModelChange,
      onScaleChange,
      onModelStatusChange,
      onPmxLoadedChange,
      onFallbackTo2D,
    };

    const latestPropsRef = useRef({
      formId,
      coating,
      action,
      walkFacing,
      modelScale,
      performanceTier,
      physicsEnabled,
      asleep,
    });
    latestPropsRef.current = {
      formId,
      coating,
      action,
      walkFacing,
      modelScale,
      performanceTier,
      physicsEnabled,
      asleep,
    };

    useImperativeHandle(
      ref,
      () => ({
        resetCamera: () => {
          controllerRef.current?.resetCamera();
        },
        playVmd: async (vmdUrl: string) => {
          if (!controllerRef.current) return false;
          return controllerRef.current.playVmd(vmdUrl);
        },
        stopVmd: () => {
          controllerRef.current?.stopVmd();
        },
        setAction: (nextAction: ActionState, durationMs?: number) => {
          controllerRef.current?.setAction(nextAction, durationMs);
        },
        setWalkDirection: (dir: -1 | 0 | 1) => {
          controllerRef.current?.setWalkDirection(dir);
        },
      }),
      [],
    );

    // Mount WebGL scene controller once, immediately sync initial state, and cleanly dispose on unmount
    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;

      const init = latestPropsRef.current;
      let ctrl: SelenaSceneController;
      try {
        ctrl = new SelenaSceneController(container, init.formId, {
          onHitZoneClick: (zone) => callbacksRef.current.onHitZoneClick?.(zone),
          onDoubleClickModel: () => callbacksRef.current.onDoubleClickModel?.(),
          onPointerOverModelChange: (isOver) => callbacksRef.current.onPointerOverModelChange?.(isOver),
          onScaleChange: (newScale) => callbacksRef.current.onScaleChange?.(newScale),
          onModelStatusChange: (status) => callbacksRef.current.onModelStatusChange?.(status),
          onPmxLoadedChange: (loaded) => callbacksRef.current.onPmxLoadedChange?.(loaded),
          onFallbackTo2D: (errMsg) => callbacksRef.current.onFallbackTo2D?.(errMsg),
        });
      } catch (err) {
        const msg =
          err instanceof Error && err.message
            ? `3D WebGL 初始化失败（${err.message}），已自动切回纯 2D 精绘立绘`
            : '3D WebGL 初始化失败，已自动切回纯 2D 精绘立绘';
        callbacksRef.current.onPmxLoadedChange?.(false);
        callbacksRef.current.onPointerOverModelChange?.(false);
        callbacksRef.current.onFallbackTo2D?.(msg);
        return;
      }

      controllerRef.current = ctrl;

      ctrl.syncState({
        performanceTier: init.performanceTier,
        physicsEnabled: init.physicsEnabled,
        modelScale: init.modelScale,
        asleep: init.asleep,
        action: init.action,
        walkFacing: init.walkFacing,
      });

      syncedRef.current = {
        performanceTier: init.performanceTier,
        physicsEnabled: init.physicsEnabled,
        modelScale: init.modelScale,
        asleep: init.asleep,
        action: init.action,
        walkFacing: init.walkFacing,
      };

      return () => {
        ctrl.dispose();
        if (controllerRef.current === ctrl) {
          controllerRef.current = null;
        }
        syncedRef.current = null;
        callbacksRef.current.onPmxLoadedChange?.(false);
        callbacksRef.current.onPointerOverModelChange?.(false);
      };
    }, []);

    // Load or swap the 3D avatar whenever form or coating asset identity changes
    useEffect(() => {
      const ctrl = controllerRef.current;
      if (!ctrl) return;
      void ctrl.setAvatar(formId, latestPropsRef.current.coating, true);
    }, [formId, coating?.id, coating?.modelUrl, coating?.format, coating?.scale, coating?.yOffset]);

    useEffect(() => {
      if (syncedRef.current?.performanceTier === performanceTier) return;
      if (syncedRef.current) syncedRef.current.performanceTier = performanceTier;
      controllerRef.current?.setPerformanceTier(performanceTier);
    }, [performanceTier]);

    useEffect(() => {
      if (syncedRef.current?.physicsEnabled === physicsEnabled) return;
      if (syncedRef.current) syncedRef.current.physicsEnabled = physicsEnabled;
      controllerRef.current?.setPhysicsEnabled(physicsEnabled);
    }, [physicsEnabled]);

    useEffect(() => {
      if (syncedRef.current?.modelScale === modelScale) return;
      if (syncedRef.current) syncedRef.current.modelScale = modelScale;
      controllerRef.current?.setModelScale(modelScale);
    }, [modelScale]);

    useEffect(() => {
      if (syncedRef.current?.asleep === asleep) return;
      if (syncedRef.current) syncedRef.current.asleep = asleep;
      controllerRef.current?.setAsleep(asleep);
    }, [asleep]);

    useEffect(() => {
      if (syncedRef.current?.action === action) return;
      if (syncedRef.current) syncedRef.current.action = action;
      controllerRef.current?.setAction(action);
    }, [action]);

    useEffect(() => {
      if (syncedRef.current?.walkFacing === walkFacing) return;
      if (syncedRef.current) syncedRef.current.walkFacing = walkFacing;
      controllerRef.current?.setWalkDirection(walkFacing);
    }, [walkFacing]);

    return <div ref={containerRef} className="w-full h-full" data-render-mode="three-3d" />;
  },
);

Stage3D.displayName = 'Stage3D';

export default Stage3D;
