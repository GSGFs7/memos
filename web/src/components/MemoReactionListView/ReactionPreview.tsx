import { Tooltip } from "@usememos/ui";
import { type ReactElement, useEffect, useRef, useState } from "react";
import { useInstance } from "@/contexts/InstanceContext";
import type { InstanceSetting_ReactionSticker } from "@/types/proto/api/instance_service_pb";
import { useTranslate } from "@/utils/i18n";

interface Props {
  reactionType: string;
  stickers?: Record<string, InstanceSetting_ReactionSticker>;
  count?: number;
  names?: string[];
  children: ReactElement;
}

export default function ReactionPreview({ reactionType, stickers, count, names, children }: Props) {
  const t = useTranslate();
  const { memoRelatedSetting } = useInstance();
  const sticker = (stickers ?? memoRelatedSetting.reactionStickers)?.[reactionType];
  const [previewOpen, setPreviewOpen] = useState(false);
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const press = useRef<{ pointerId: number; x: number; y: number } | null>(null);
  const suppressClick = useRef(false);

  const cancelPress = () => {
    if (pressTimer.current !== null) {
      clearTimeout(pressTimer.current);
      pressTimer.current = null;
    }
    press.current = null;
    if (suppressClick.current) setPreviewOpen(false);
  };

  useEffect(() => {
    return () => {
      if (pressTimer.current !== null) clearTimeout(pressTimer.current);
    };
  }, []);

  return (
    <Tooltip.Provider>
      <Tooltip.Root open={previewOpen} onOpenChange={setPreviewOpen}>
        <Tooltip.Trigger
          data-slot="tooltip-trigger"
          style={{ WebkitTouchCallout: "none", userSelect: "none" }}
          onPointerDown={(event) => {
            cancelPress();
            suppressClick.current = false;
            if (event.pointerType !== "touch" && event.pointerType !== "pen") return;
            press.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
            pressTimer.current = setTimeout(() => {
              pressTimer.current = null;
              suppressClick.current = true;
              setPreviewOpen(true);
            }, 500);
          }}
          onPointerMove={(event) => {
            const start = press.current;
            if (start?.pointerId === event.pointerId && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 10) {
              cancelPress();
            }
          }}
          onPointerUp={cancelPress}
          onPointerCancel={cancelPress}
          onPointerLeave={cancelPress}
          onContextMenu={(event) => {
            if (press.current || suppressClick.current) event.preventDefault();
          }}
          onClickCapture={(event) => {
            // Touch browsers can dispatch a click after pointerup, even after a long press.
            if (suppressClick.current) {
              event.preventDefault();
              event.stopPropagation();
            }
          }}
          render={children}
        />
        <Tooltip.Popup data-slot="tooltip-content" className="max-w-64">
          {sticker ? (
            <>
              <img src={sticker.image} alt={sticker.name} draggable={false} className="mx-auto my-1 size-40 object-contain" />
              <p className="break-words text-center mu-caption font-medium leading-relaxed">{sticker.name}</p>
            </>
          ) : (
            <span aria-hidden="true" className="my-2 block text-center text-4xl leading-none">
              {reactionType}
            </span>
          )}
          {count !== undefined && <p className="text-center mu-caption leading-relaxed">{t("memo.reaction-count", { count })}</p>}
          {names?.length ? <p>{names.join(", ")}</p> : null}
        </Tooltip.Popup>
      </Tooltip.Root>
    </Tooltip.Provider>
  );
}
