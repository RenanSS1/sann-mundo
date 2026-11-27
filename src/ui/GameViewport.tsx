/**
 * Viewport React que hospeda a instância da cena Three.js (ClearanceScene)
 * e sincroniza alterações de equipamento, velocidade de simulação e estado de trabalho.
 */

import { useEffect, useImperativeHandle, useRef, forwardRef } from 'react';
import { ClearanceScene, type SceneInteractTarget } from '../game/ClearanceScene';
import type { PlayerHudStatus } from '../game/types';
import type { EquipmentState } from '../sprites/paperDollTypes';

export interface GameViewportHandle {
  notifyGatherCycleComplete: (targetId: string) => void;
  isNodeRespawning: (targetId: string) => boolean;
  notifyTrainingStrike: (targetId: string) => void;
}

interface GameViewportProps {
  equipment: EquipmentState;
  simSpeed: number;
  isWorking: boolean;
  workingTargetId: string | null;
  onStatusChange: (status: PlayerHudStatus) => void;
  onArriveAtInteractable: (target: SceneInteractTarget) => void;
  onCancelCurrentAction: () => void;
}

export const GameViewport = forwardRef<GameViewportHandle, GameViewportProps>(
  function GameViewport(
    {
      equipment,
      simSpeed,
      isWorking,
      workingTargetId,
      onStatusChange,
      onArriveAtInteractable,
      onCancelCurrentAction,
    },
    ref
  ) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const sceneRef = useRef<ClearanceScene | null>(null);

    const callbacksRef = useRef({
      onStatusChange,
      onArriveAtInteractable,
      onCancelCurrentAction,
    });

    useEffect(() => {
      callbacksRef.current = {
        onStatusChange,
        onArriveAtInteractable,
        onCancelCurrentAction,
      };
    }, [onStatusChange, onArriveAtInteractable, onCancelCurrentAction]);

    useImperativeHandle(ref, () => ({
      notifyGatherCycleComplete: (targetId: string) => {
        sceneRef.current?.notifyGatherCycleComplete(targetId);
      },
      isNodeRespawning: (targetId: string) => {
        return sceneRef.current?.isNodeRespawning(targetId) ?? false;
      },
      notifyTrainingStrike: (targetId: string) => {
        sceneRef.current?.notifyTrainingStrike(targetId);
      },
    }));

    const initialEquipmentRef = useRef(equipment);

    useEffect(() => {
      const el = containerRef.current;
      if (!el) return;

      const instance = new ClearanceScene(
        el,
        {
          onStatusChange: (status) => callbacksRef.current.onStatusChange(status),
          onArriveAtInteractable: (target) => callbacksRef.current.onArriveAtInteractable(target),
          onCancelCurrentAction: () => callbacksRef.current.onCancelCurrentAction(),
        },
        initialEquipmentRef.current
      );
      sceneRef.current = instance;

      return () => {
        instance.dispose();
        sceneRef.current = null;
      };
    }, []);

    useEffect(() => {
      sceneRef.current?.setEquipment(equipment);
    }, [equipment]);

    useEffect(() => {
      sceneRef.current?.setSimSpeed(simSpeed);
    }, [simSpeed]);

    useEffect(() => {
      sceneRef.current?.setWorkingState(isWorking, workingTargetId);
    }, [isWorking, workingTargetId]);

    return <div ref={containerRef} className="game-viewport" />;
  }
);
